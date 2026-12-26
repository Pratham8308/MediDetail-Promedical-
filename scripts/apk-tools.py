#!/usr/bin/env python3
"""
MediDetail Pro — Self-Contained Android APK Packager, Zipalign, Signer (v1 + v2) & Verifier.
Uses only Python standard library + OpenSSL CLI so APKs can always be packaged,
aligned, signed with android-build/release.keystore, and verified in any environment.
"""

import argparse
import base64
import hashlib
import os
import re
import struct
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
import zipfile
import zlib
from pathlib import Path

ANDROID_NS = "{http://schemas.android.com/apk/res/android}"
APK_SIG_BLOCK_MAGIC = b"APK Sig Block 42"
APK_SIGNATURE_SCHEME_V2_BLOCK_ID = 0x7109871A
APK_PADDING_BLOCK_ID = 0x42726577
SIGNATURE_RSA_PKCS1_V15_WITH_SHA256 = 0x0103
CHUNK_SIZE_BYTES = 1048576  # 1 MiB

# Extensions kept uncompressed inside APK (fast random access & zero double-compression)
STORED_EXTENSIONS = {
    ".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp",
    ".arsc", ".dat", ".mp3", ".mp4", ".ogg", ".wav",
    ".woff2", ".woff", ".ttf",
}


# ---------------------------------------------------------------------------
# Binary AndroidManifest.xml (AXML) Inspector & Version Patcher
# ---------------------------------------------------------------------------

def parse_axml_manifest_info(axml: bytes) -> dict:
    """Extract package, versionCode, and versionName from compiled binary AndroidManifest.xml."""
    pos = 8
    strings = []
    res_ids = []
    info = {"package": None, "versionCode": None, "versionName": None}

    while pos + 8 <= len(axml):
        ctype, _hlen, clen = struct.unpack("<HHI", axml[pos:pos + 8])
        if clen < 8 or pos + clen > len(axml):
            break
        if ctype == 0x0001:  # RES_STRING_POOL_TYPE
            scount, _stcount, flags, soff, _st_off = struct.unpack("<IIIII", axml[pos + 8:pos + 28])
            is_utf8 = bool(flags & (1 << 8))
            offsets = struct.unpack(f"<{scount}I", axml[pos + 28:pos + 28 + 4 * scount])
            sbase = pos + soff
            for o in offsets:
                if is_utf8:
                    u16_len = axml[sbase + o]
                    skip = 2 if (u16_len & 0x80) else 1
                    u8_len = axml[sbase + o + skip]
                    skip2 = 2 if (u8_len & 0x80) else 1
                    slen = ((u8_len & 0x7F) << 8 | axml[sbase + o + skip + 1]) if skip2 == 2 else u8_len
                    raw = axml[sbase + o + skip + skip2:sbase + o + skip + skip2 + slen]
                    strings.append(raw.decode("utf-8", errors="replace"))
                else:
                    slen = struct.unpack("<H", axml[sbase + o:sbase + o + 2])[0]
                    raw = axml[sbase + o + 2:sbase + o + 2 + slen * 2]
                    strings.append(raw.decode("utf-16le", errors="replace"))
        elif ctype == 0x0180:  # RES_XML_RESOURCE_MAP_TYPE
            cnt = (clen - 8) // 4
            res_ids = list(struct.unpack(f"<{cnt}I", axml[pos + 8:pos + clen]))
        elif ctype == 0x0102:  # RES_XML_START_ELEMENT_TYPE
            name_idx = struct.unpack("<I", axml[pos + 20:pos + 24])[0]
            attr_count = struct.unpack("<H", axml[pos + 28:pos + 30])[0]
            tag = strings[name_idx] if name_idx < len(strings) else ""
            if tag == "manifest":
                for a in range(attr_count):
                    ap = pos + 36 + a * 20
                    _ns, aname_idx, _raw, _tsize, _res0, dtype, dval = struct.unpack("<IIIHBBI", axml[ap:ap + 20])
                    aname = strings[aname_idx] if aname_idx < len(strings) else ""
                    rid = res_ids[aname_idx] if aname_idx < len(res_ids) else 0
                    if rid == 0x0101021B or aname == "versionCode":
                        info["versionCode"] = dval
                    elif rid == 0x0101021C or aname == "versionName":
                        info["versionName"] = strings[dval] if dval < len(strings) else str(dval)
                    elif aname == "package":
                        info["package"] = strings[dval] if dval < len(strings) else None
                break
        pos += clen
    return info


def rebuild_utf16_string_pool(strings: list[str], header_flags: int = 0) -> bytes:
    """Rebuild an AXML UTF-16LE RES_STRING_POOL_TYPE chunk cleanly for any string lengths."""
    encoded_entries = []
    offsets = []
    cursor = 0
    for s in strings:
        utf16 = s.encode("utf-16le")
        entry = struct.pack("<H", len(s)) + utf16 + b"\x00\x00"
        offsets.append(cursor)
        encoded_entries.append(entry)
        cursor += len(entry)

    string_data = b"".join(encoded_entries)
    header_size = 28
    offsets_bytes = struct.pack(f"<{len(offsets)}I", *offsets)
    strings_start = header_size + len(offsets_bytes)

    unpadded_len = strings_start + len(string_data)
    pad = (4 - (unpadded_len % 4)) % 4
    chunk_size = unpadded_len + pad

    return (
        struct.pack("<HHI", 0x0001, header_size, chunk_size)
        + struct.pack("<IIIII", len(strings), 0, header_flags & ~(1 << 8), strings_start, 0)
        + offsets_bytes
        + string_data
        + (b"\x00" * pad)
    )


def patch_axml_version(axml: bytes, version_code: int, version_name: str) -> bytes:
    """Update android:versionCode and android:versionName inside compiled binary AXML."""
    sp_type, _sp_hdr, sp_len = struct.unpack("<HHI", axml[8:16])
    if sp_type != 0x0001:
        raise RuntimeError("Expected AXML StringPool chunk at offset 8")

    scount, _stcount, flags, soff, _st_off = struct.unpack("<IIIII", axml[16:36])
    is_utf8 = bool(flags & (1 << 8))
    offsets = struct.unpack(f"<{scount}I", axml[36:36 + 4 * scount])
    sbase = 8 + soff
    strings = []
    for o in offsets:
        if is_utf8:
            u16_len = axml[sbase + o]
            skip = 2 if (u16_len & 0x80) else 1
            u8_len = axml[sbase + o + skip]
            skip2 = 2 if (u8_len & 0x80) else 1
            slen = ((u8_len & 0x7F) << 8 | axml[sbase + o + skip + 1]) if skip2 == 2 else u8_len
            strings.append(axml[sbase + o + skip + skip2:sbase + o + skip + skip2 + slen].decode("utf-8", errors="replace"))
        else:
            slen = struct.unpack("<H", axml[sbase + o:sbase + o + 2])[0]
            strings.append(axml[sbase + o + 2:sbase + o + 2 + slen * 2].decode("utf-16le", errors="replace"))

    rest = bytearray(axml[8 + sp_len:])
    pos = 0
    res_ids = []
    vname_str_idx = None
    while pos + 8 <= len(rest):
        ctype, _hlen, clen = struct.unpack("<HHI", rest[pos:pos + 8])
        if ctype == 0x0180:
            cnt = (clen - 8) // 4
            res_ids = list(struct.unpack(f"<{cnt}I", rest[pos + 8:pos + clen]))
        elif ctype == 0x0102:
            name_idx = struct.unpack("<I", rest[pos + 20:pos + 24])[0]
            attr_count = struct.unpack("<H", rest[pos + 28:pos + 30])[0]
            tag = strings[name_idx] if name_idx < len(strings) else ""
            if tag == "manifest":
                for a in range(attr_count):
                    ap = pos + 36 + a * 20
                    _ns, aname_idx, _raw, _tsize, _res0, _dtype, dval = struct.unpack("<IIIHBBI", rest[ap:ap + 20])
                    aname = strings[aname_idx] if aname_idx < len(strings) else ""
                    rid = res_ids[aname_idx] if aname_idx < len(res_ids) else 0
                    if rid == 0x0101021B or aname == "versionCode":
                        struct.pack_into("<I", rest, ap + 16, int(version_code))
                    elif rid == 0x0101021C or aname == "versionName":
                        vname_str_idx = dval
                break
        pos += clen

    if vname_str_idx is not None and vname_str_idx < len(strings):
        strings[vname_str_idx] = version_name

    new_sp = rebuild_utf16_string_pool(strings, flags)
    total_len = 8 + len(new_sp) + len(rest)
    return struct.pack("<HHI", 0x0003, 8, total_len) + new_sp + bytes(rest)


def read_manifest_xml_version(manifest_xml_path: Path) -> tuple[int, str]:
    root = ET.parse(manifest_xml_path).getroot()
    vcode = int(root.attrib[f"{ANDROID_NS}versionCode"])
    vname = str(root.attrib[f"{ANDROID_NS}versionName"])
    return vcode, vname


# ---------------------------------------------------------------------------
# Deterministic ZIP Writer with 4-Byte Zipalign + 4096-Byte End Alignment
# ---------------------------------------------------------------------------

def raw_deflate(data: bytes) -> bytes:
    co = zlib.compressobj(level=6, method=zlib.DEFLATED, wbits=-zlib.MAX_WBITS)
    return co.compress(data) + co.flush()


def write_aligned_zip(
    entries: list[tuple[str, bytes, bool]],
    out_path: Path,
    align_end_to_4096: bool = False,
) -> None:
    """
    Write deterministic ZIP where:
      - Uncompressed (stored=True) entries have their file data 4-byte aligned via Local File Header extra field.
      - Optional align_end_to_4096 pads the LAST entry's extra field so Central Directory starts on a 4096-byte page boundary.
    entries: list of (arcname, raw_bytes, compress_deflate)
    """
    dos_time = 0
    dos_date = 0x0021  # 1980-01-01 00:00:00

    local_chunks = []
    cd_chunks = []
    cursor = 0

    for idx, (arcname, raw_data, compress_deflate) in enumerate(entries):
        name_bytes = arcname.encode("utf-8")
        crc = zlib.crc32(raw_data) & 0xFFFFFFFF

        if compress_deflate:
            method = zipfile.ZIP_DEFLATED
            payload = raw_deflate(raw_data)
            # Fall back to STORED if deflate doesn't save space
            if len(payload) >= len(raw_data):
                method = zipfile.ZIP_STORED
                payload = raw_data
        else:
            method = zipfile.ZIP_STORED
            payload = raw_data

        is_last = idx == len(entries) - 1
        base_data_offset = cursor + 30 + len(name_bytes)

        if is_last and align_end_to_4096:
            # Make (cursor + 30 + len(name_bytes) + pad + len(payload)) % 4096 == 0
            # Emit a spec-compliant ZIP TLV extra field (Android zipalign ID 0xD935).
            pad = (4096 - ((base_data_offset + len(payload)) % 4096)) % 4096
            if pad != 0:
                if pad < 4:
                    pad += 4096
                extra = struct.pack("<HH", 0xD935, pad - 4) + (b"\x00" * (pad - 4))
            else:
                extra = b""
        elif method == zipfile.ZIP_STORED:
            pad = (4 - (base_data_offset % 4)) % 4
            extra = b"\x00" * pad
        else:
            extra = b""

        local_hdr = struct.pack(
            "<IHHHHHIIIHH",
            0x04034B50,
            20,          # version needed
            0x0800,      # UTF-8 flag
            method,
            dos_time,
            dos_date,
            crc,
            len(payload),
            len(raw_data),
            len(name_bytes),
            len(extra),
        )

        header_offset = cursor
        local_chunks.append(local_hdr)
        local_chunks.append(name_bytes)
        local_chunks.append(extra)
        local_chunks.append(payload)
        cursor += len(local_hdr) + len(name_bytes) + len(extra) + len(payload)

        cd_hdr = struct.pack(
            "<IHHHHHHIIIHHHHHII",
            0x02014B50,
            0x031E,      # version made by
            20,          # version needed
            0x0800,      # UTF-8 flag
            method,
            dos_time,
            dos_date,
            crc,
            len(payload),
            len(raw_data),
            len(name_bytes),
            0,           # CD extra length
            0,           # comment length
            0,           # disk start
            0,           # internal attrs
            0,           # external attrs
            header_offset,
        )
        cd_chunks.append(cd_hdr)
        cd_chunks.append(name_bytes)

    cd_offset = cursor
    cd_bytes = b"".join(cd_chunks)
    eocd = struct.pack(
        "<IHHHHIIH",
        0x06054B50,
        0,
        0,
        len(entries),
        len(entries),
        len(cd_bytes),
        cd_offset,
        0,
    )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "wb") as f:
        for c in local_chunks:
            f.write(c)
        f.write(cd_bytes)
        f.write(eocd)


# ---------------------------------------------------------------------------
# Packaging Command
# ---------------------------------------------------------------------------

def cmd_package(manifest_xml: Path, base_dir: Path, assets_dir: Path, out_apk: Path) -> None:
    if not manifest_xml.is_file():
        raise FileNotFoundError(f"Missing manifest XML: {manifest_xml}")
    if not base_dir.is_dir():
        raise FileNotFoundError(f"Missing compiled base dir: {base_dir}")
    if not assets_dir.is_dir():
        raise FileNotFoundError(f"Missing assets dir: {assets_dir}")

    vcode, vname = read_manifest_xml_version(manifest_xml)
    raw_axml = (base_dir / "AndroidManifest.xml").read_bytes()
    patched_axml = patch_axml_version(raw_axml, vcode, vname)

    entries: list[tuple[str, bytes, bool]] = []

    # 1. Binary AndroidManifest.xml (deflated)
    entries.append(("AndroidManifest.xml", patched_axml, True))

    # 2. All web assets from android-build/assets -> assets/...
    asset_files = sorted(
        p for p in assets_dir.rglob("*")
        if p.is_file() and not p.name.endswith(".apk") and not p.name.endswith(".idsig")
    )
    for p in asset_files:
        rel = p.relative_to(assets_dir).as_posix()
        arcname = f"assets/{rel}"
        compress = p.suffix.lower() not in STORED_EXTENSIONS
        entries.append((arcname, p.read_bytes(), compress))

    # 3. Compiled res/**
    res_dir = base_dir / "res"
    if res_dir.is_dir():
        for p in sorted(res_dir.rglob("*")):
            if p.is_file():
                rel = p.relative_to(base_dir).as_posix()
                compress = p.suffix.lower() not in STORED_EXTENSIONS
                entries.append((rel, p.read_bytes(), compress))

    # 4. Compiled resources.arsc (MUST be STORED & 4-byte aligned for Android 11+)
    entries.append(("resources.arsc", (base_dir / "resources.arsc").read_bytes(), False))

    # 5. Compiled classes.dex (deflated, placed at end so META-INF can follow cleanly)
    entries.append(("classes.dex", (base_dir / "classes.dex").read_bytes(), True))

    write_aligned_zip(entries, out_apk, align_end_to_4096=False)
    print(f"Packaged aligned APK: {out_apk} (versionCode={vcode}, versionName={vname}, entries={len(entries)})")


# ---------------------------------------------------------------------------
# APK v1 (JAR) + APK Signature Scheme v2 Signing Engine
# ---------------------------------------------------------------------------

def wrap_manifest_line(line: str) -> bytes:
    """Wrap a JAR manifest line to <= 72 UTF-8 bytes per line with CRLF endings."""
    raw = line.encode("utf-8")
    if len(raw) <= 70:
        return raw + b"\r\n"

    chunks = []
    pos = 0
    # First line max 70 bytes; continuation lines start with ' ' and carry max 69 bytes
    while pos < len(raw):
        limit = 70 if pos == 0 else 69
        end = min(len(raw), pos + limit)
        # Avoid splitting multi-byte UTF-8 sequences
        while end > pos and end < len(raw) and (raw[end] & 0xC0) == 0x80:
            end -= 1
        prefix = b"" if pos == 0 else b" "
        chunks.append(prefix + raw[pos:end] + b"\r\n")
        pos = end
    return b"".join(chunks)


def b64_sha256(data: bytes) -> str:
    return base64.b64encode(hashlib.sha256(data).digest()).decode("ascii")


def build_v1_manifest_and_sf(non_meta_entries: list[tuple[str, bytes]]) -> tuple[bytes, bytes]:
    manifest_header = b"Manifest-Version: 1.0\r\nCreated-By: MediDetail APK Tool 1.0\r\n\r\n"
    mf_sections = []
    sf_sections = []

    for arcname, raw_bytes in non_meta_entries:
        sec_bytes = (
            wrap_manifest_line(f"Name: {arcname}")
            + wrap_manifest_line(f"SHA-256-Digest: {b64_sha256(raw_bytes)}")
            + b"\r\n"
        )
        mf_sections.append(sec_bytes)
        sf_sec_bytes = (
            wrap_manifest_line(f"Name: {arcname}")
            + wrap_manifest_line(f"SHA-256-Digest: {b64_sha256(sec_bytes)}")
            + b"\r\n"
        )
        sf_sections.append(sf_sec_bytes)

    manifest_bytes = manifest_header + b"".join(mf_sections)

    sf_header = (
        b"Signature-Version: 1.0\r\n"
        b"Created-By: 1.0 (Android)\r\n"
        + wrap_manifest_line(f"SHA-256-Digest-Manifest: {b64_sha256(manifest_bytes)}")
        + b"X-Android-APK-Signed: 2\r\n\r\n"
    )
    sf_bytes = sf_header + b"".join(sf_sections)
    return manifest_bytes, sf_bytes


def len_prefixed(data: bytes) -> bytes:
    return struct.pack("<I", len(data)) + data


def compute_v2_content_digest(sec1: bytes, sec3_cd: bytes, sec4_eocd_patched: bytes) -> bytes:
    chunks = []
    for section in (sec1, sec3_cd, sec4_eocd_patched):
        if len(section) == 0:
            chunks.append(hashlib.sha256(b"\xA5" + struct.pack("<I", 0)).digest())
        else:
            for i in range(0, len(section), CHUNK_SIZE_BYTES):
                c = section[i:i + CHUNK_SIZE_BYTES]
                chunks.append(hashlib.sha256(b"\xA5" + struct.pack("<I", len(c)) + c).digest())
    return hashlib.sha256(b"\x5A" + struct.pack("<I", len(chunks)) + b"".join(chunks)).digest()


def cmd_sign(in_apk: Path, keystore: Path, password: str, out_apk: Path, alias_name: str = "MEDIDETA") -> None:
    if not in_apk.is_file():
        raise FileNotFoundError(f"Missing input APK: {in_apk}")
    if not keystore.is_file():
        raise FileNotFoundError(f"Missing keystore: {keystore}")

    with tempfile.TemporaryDirectory() as td:
        td_path = Path(td)
        key_pem = td_path / "key.pem"
        cert_pem = td_path / "cert.pem"
        cert_der = td_path / "cert.der"
        pubkey_der = td_path / "pubkey.der"

        subprocess.check_call(
            ["openssl", "pkcs12", "-in", str(keystore), "-passin", f"pass:{password}", "-nocerts", "-nodes", "-out", str(key_pem)],
            stderr=subprocess.DEVNULL,
        )
        subprocess.check_call(
            ["openssl", "pkcs12", "-in", str(keystore), "-passin", f"pass:{password}", "-nokeys", "-clcerts", "-out", str(cert_pem)],
            stderr=subprocess.DEVNULL,
        )
        subprocess.check_call(
            ["openssl", "x509", "-in", str(cert_pem), "-outform", "DER", "-out", str(cert_der)],
            stderr=subprocess.DEVNULL,
        )
        subprocess.check_call(
            ["openssl", "x509", "-in", str(cert_pem), "-pubkey", "-noout", "-out", str(td_path / "pubkey.pem")],
            stderr=subprocess.DEVNULL,
        )
        subprocess.check_call(
            ["openssl", "pkey", "-pubin", "-in", str(td_path / "pubkey.pem"), "-outform", "DER", "-out", str(pubkey_der)],
            stderr=subprocess.DEVNULL,
        )

        # Read all non-META-INF entries from input APK
        entries_for_zip: list[tuple[str, bytes, bool]] = []
        entries_for_manifest: list[tuple[str, bytes]] = []
        with zipfile.ZipFile(in_apk, "r") as z:
            for info in z.infolist():
                if info.filename.startswith("META-INF/"):
                    continue
                data = z.read(info.filename)
                compress = info.compress_type != zipfile.ZIP_STORED
                entries_for_zip.append((info.filename, data, compress))
                entries_for_manifest.append((info.filename, data))

        # 1. Build v1 JAR Signature (MANIFEST.MF, <ALIAS>.SF, <ALIAS>.RSA)
        manifest_bytes, sf_bytes = build_v1_manifest_and_sf(entries_for_manifest)
        sf_file = td_path / f"{alias_name}.SF"
        rsa_file = td_path / f"{alias_name}.RSA"
        sf_file.write_bytes(sf_bytes)
        subprocess.check_call(
            [
                "openssl", "cms", "-sign",
                "-in", str(sf_file),
                "-signer", str(cert_pem),
                "-inkey", str(key_pem),
                "-binary", "-noattr", "-md", "sha256",
                "-outform", "DER", "-out", str(rsa_file),
            ],
            stderr=subprocess.DEVNULL,
        )
        rsa_bytes = rsa_file.read_bytes()

        # Append v1 signature entries and write ZIP aligned to 4096-byte page boundary at CD start
        entries_for_zip.append((f"META-INF/{alias_name}.SF", sf_bytes, True))
        entries_for_zip.append((f"META-INF/{alias_name}.RSA", rsa_bytes, True))
        entries_for_zip.append(("META-INF/MANIFEST.MF", manifest_bytes, True))

        v1_zip_path = td_path / "v1_signed.apk"
        write_aligned_zip(entries_for_zip, v1_zip_path, align_end_to_4096=True)

        # 2. Build APK Signature Scheme v2 Block
        v1_bytes = v1_zip_path.read_bytes()
        eocd_pos = v1_bytes.rfind(b"PK\x05\x06")
        if eocd_pos < 0:
            raise RuntimeError("Invalid ZIP: EOCD not found")
        cd_size, cd_offset = struct.unpack("<II", v1_bytes[eocd_pos + 12:eocd_pos + 20])

        sec1 = v1_bytes[:cd_offset]
        sec3_cd = v1_bytes[cd_offset:eocd_pos]
        sec4_eocd_for_digest = bytearray(v1_bytes[eocd_pos:])
        struct.pack_into("<I", sec4_eocd_for_digest, 16, len(sec1))

        apk_digest = compute_v2_content_digest(sec1, sec3_cd, bytes(sec4_eocd_for_digest))

        digest_pair = len_prefixed(struct.pack("<I", SIGNATURE_RSA_PKCS1_V15_WITH_SHA256) + len_prefixed(apk_digest))
        digests_seq = len_prefixed(digest_pair)
        certs_seq = len_prefixed(len_prefixed(cert_der.read_bytes()))
        attrs_seq = len_prefixed(b"")  # Empty attributes for pure v2
        signed_data = digests_seq + certs_seq + attrs_seq

        sd_file = td_path / "v2_signed_data.bin"
        sd_sig_file = td_path / "v2_sig.bin"
        sd_file.write_bytes(signed_data)
        subprocess.check_call(
            ["openssl", "dgst", "-sha256", "-sign", str(key_pem), "-out", str(sd_sig_file), str(sd_file)],
            stderr=subprocess.DEVNULL,
        )
        sig_bytes = sd_sig_file.read_bytes()

        sig_pair = len_prefixed(struct.pack("<I", SIGNATURE_RSA_PKCS1_V15_WITH_SHA256) + len_prefixed(sig_bytes))
        signatures_seq = len_prefixed(sig_pair)
        pubkey_seq = len_prefixed(pubkey_der.read_bytes())

        signer_blob = len_prefixed(signed_data) + signatures_seq + pubkey_seq
        signers_seq = len_prefixed(len_prefixed(signer_blob))

        v2_pair = struct.pack("<QI", 4 + len(signers_seq), APK_SIGNATURE_SCHEME_V2_BLOCK_ID) + signers_seq

        # Pad APK Signing Block to a multiple of 4096 bytes using official padding block ID 0x42726577
        # Total block = 8 (size_of_block) + v2_pair + pad_pair + 8 (size_of_block) + 16 (magic)
        raw_size_without_pad = 8 + len(v2_pair) + 24
        rem = raw_size_without_pad % 4096
        if rem != 0:
            needed = 4096 - rem
            if needed < 12:
                needed += 4096
            pad_payload = b"\x00" * (needed - 12)
            pad_pair = struct.pack("<QI", 4 + len(pad_payload), APK_PADDING_BLOCK_ID) + pad_payload
        else:
            pad_pair = b""

        pairs_bytes = v2_pair + pad_pair
        block_size_field = len(pairs_bytes) + 24  # pairs + 8 (trailer size) + 16 (magic)
        sig_block = (
            struct.pack("<Q", block_size_field)
            + pairs_bytes
            + struct.pack("<Q", block_size_field)
            + APK_SIG_BLOCK_MAGIC
        )

        new_cd_offset = len(sec1) + len(sig_block)
        sec4_final_eocd = bytearray(v1_bytes[eocd_pos:])
        struct.pack_into("<I", sec4_final_eocd, 16, new_cd_offset)

        out_apk.parent.mkdir(parents=True, exist_ok=True)
        with open(out_apk, "wb") as f:
            f.write(sec1)
            f.write(sig_block)
            f.write(sec3_cd)
            f.write(sec4_final_eocd)

    print(f"Signed APK (v1 + v2 + 4-byte zipalign): {out_apk} ({out_apk.stat().st_size:,} bytes)")


# ---------------------------------------------------------------------------
# Comprehensive APK Verification (Manifest + Zipalign + v1 + v2)
# ---------------------------------------------------------------------------

def parse_manifest_sections(manifest_text: str) -> dict[str, tuple[bytes, str]]:
    """Parse MANIFEST.MF or .SF entries returning {name: (raw_section_bytes, sha256_digest)}."""
    sections = {}
    # Split by blank CRLF lines; preserve exact raw bytes per section
    raw_blocks = re.split(r"(?:\r?\n){2,}", manifest_text.strip("\r\n"))
    for block in raw_blocks[1:]:  # Skip main header block
        sec_raw = (block.replace("\r\n", "\n").replace("\n", "\r\n") + "\r\n\r\n").encode("utf-8")
        unfolded = re.sub(r"\r?\n ", "", block)
        name = None
        digest = None
        for line in unfolded.splitlines():
            if line.startswith("Name: "):
                name = line[6:]
            elif line.startswith("SHA-256-Digest: "):
                digest = line[16:]
        if name and digest:
            sections[name] = (sec_raw, digest)
    return sections


def cmd_verify(apk_path: Path, expected_keystore: Path | None = None, password: str = "medidetail2026") -> None:
    if not apk_path.is_file():
        raise FileNotFoundError(f"APK not found: {apk_path}")

    d = apk_path.read_bytes()

    # 1. ZIP & Zipalign Verification + Manifest AXML
    with zipfile.ZipFile(apk_path, "r") as z:
        axml = z.read("AndroidManifest.xml")
        axml_info = parse_axml_manifest_info(axml)

        unaligned = []
        arsc_aligned = False
        for info in z.infolist():
            if info.compress_type == zipfile.ZIP_STORED:
                nlen, lfh_elen = struct.unpack("<HH", d[info.header_offset + 26:info.header_offset + 30])
                data_off = info.header_offset + 30 + nlen + lfh_elen
                if info.filename == "resources.arsc":
                    arsc_aligned = (data_off % 4 == 0)
                if data_off % 4 != 0:
                    unaligned.append((info.filename, data_off % 4))

        if not arsc_aligned:
            raise AssertionError("resources.arsc is NOT uncompressed & 4-byte aligned!")
        if unaligned:
            print(f"Warning: {len(unaligned)} non-arsc STORED entries unaligned (first: {unaligned[0]})")

        # 2. v1 JAR Signature Verification
        mf_bytes = z.read("META-INF/MANIFEST.MF")
        sf_candidates = [n for n in z.namelist() if n.startswith("META-INF/") and n.endswith(".SF")]
        if not sf_candidates:
            raise AssertionError("Missing v1 .SF signature file in META-INF/")
        sf_name = sf_candidates[0]
        rsa_name = sf_name[:-3] + ".RSA"
        sf_bytes = z.read(sf_name)
        rsa_bytes = z.read(rsa_name)

        mf_entries = parse_manifest_sections(mf_bytes.decode("utf-8"))
        sf_entries = parse_manifest_sections(sf_bytes.decode("utf-8"))

        for info in z.infolist():
            if info.filename.startswith("META-INF/"):
                continue
            raw = z.read(info.filename)
            actual_b64 = b64_sha256(raw)
            if info.filename not in mf_entries:
                raise AssertionError(f"Entry missing from MANIFEST.MF: {info.filename}")
            sec_raw, mf_dig = mf_entries[info.filename]
            if actual_b64 != mf_dig:
                raise AssertionError(f"MANIFEST.MF digest mismatch for {info.filename}")
            if info.filename not in sf_entries:
                raise AssertionError(f"Entry missing from {sf_name}: {info.filename}")
            _, sf_dig = sf_entries[info.filename]
            if b64_sha256(sec_raw) != sf_dig:
                raise AssertionError(f"{sf_name} section digest mismatch for {info.filename}")

        with tempfile.TemporaryDirectory() as td:
            td_path = Path(td)
            sf_p = td_path / "sig.sf"
            rsa_p = td_path / "sig.rsa"
            sf_p.write_bytes(sf_bytes)
            rsa_p.write_bytes(rsa_bytes)
            res = subprocess.run(
                ["openssl", "cms", "-verify", "-inform", "DER", "-in", str(rsa_p), "-content", str(sf_p), "-noverify", "-out", "/dev/null"],
                capture_output=True, text=True,
            )
            if res.returncode != 0:
                raise AssertionError(f"v1 PKCS#7 CMS signature verification failed: {res.stderr}")

    # 3. APK Signature Scheme v2 Verification
    eocd_pos = d.rfind(b"PK\x05\x06")
    if eocd_pos < 0:
        raise AssertionError("EOCD not found")
    cd_size, cd_offset = struct.unpack("<II", d[eocd_pos + 12:eocd_pos + 20])
    if cd_offset < 32 or d[cd_offset - 16:cd_offset] != APK_SIG_BLOCK_MAGIC:
        raise AssertionError("Missing APK Signing Block 42 magic")

    blk_size_bottom = struct.unpack("<Q", d[cd_offset - 24:cd_offset - 16])[0]
    blk_start = cd_offset - blk_size_bottom - 8
    blk_size_top = struct.unpack("<Q", d[blk_start:blk_start + 8])[0]
    if blk_size_top != blk_size_bottom:
        raise AssertionError("APK Signing Block top/bottom sizes disagree")

    pos = blk_start + 8
    v2_val = None
    while pos < cd_offset - 24:
        plen = struct.unpack("<Q", d[pos:pos + 8])[0]
        pid = struct.unpack("<I", d[pos + 8:pos + 12])[0]
        if pid == APK_SIGNATURE_SCHEME_V2_BLOCK_ID:
            v2_val = d[pos + 12:pos + 8 + plen]
        pos += 8 + plen
    if v2_val is None:
        raise AssertionError("Missing APK Signature Scheme v2 block (0x7109871a)")

    _signers_len = struct.unpack("<I", v2_val[0:4])[0]
    signer_len = struct.unpack("<I", v2_val[4:8])[0]
    signer = v2_val[8:8 + signer_len]
    sd_len = struct.unpack("<I", signer[0:4])[0]
    signed_data = signer[4:4 + sd_len]
    sigs_off = 4 + sd_len
    sigs_len = struct.unpack("<I", signer[sigs_off:sigs_off + 4])[0]
    sig1_len = struct.unpack("<I", signer[sigs_off + 4:sigs_off + 8])[0]
    sig1 = signer[sigs_off + 8:sigs_off + 8 + sig1_len]
    sig_alg, sig_bytes_len = struct.unpack("<II", sig1[0:8])
    sig_bytes = sig1[8:8 + sig_bytes_len]
    pk_off = sigs_off + 4 + sigs_len
    pk_len = struct.unpack("<I", signer[pk_off:pk_off + 4])[0]
    pk_bytes = signer[pk_off + 4:pk_off + 4 + pk_len]

    dig_val_len = struct.unpack("<I", signed_data[12:16])[0]
    dig_val = signed_data[16:16 + dig_val_len]
    cert_len_off = 4 + struct.unpack("<I", signed_data[0:4])[0]
    cert1_len = struct.unpack("<I", signed_data[cert_len_off + 4:cert_len_off + 8])[0]
    cert1_der = signed_data[cert_len_off + 8:cert_len_off + 8 + cert1_len]
    cert_sha256 = hashlib.sha256(cert1_der).hexdigest()

    sec1 = d[:blk_start]
    sec3 = d[cd_offset:eocd_pos]
    sec4 = bytearray(d[eocd_pos:])
    struct.pack_into("<I", sec4, 16, blk_start)
    computed_digest = compute_v2_content_digest(sec1, sec3, bytes(sec4))
    if computed_digest != dig_val:
        raise AssertionError("v2 APK content digest mismatch!")

    with tempfile.TemporaryDirectory() as td:
        td_path = Path(td)
        (td_path / "sd.bin").write_bytes(signed_data)
        (td_path / "sig.bin").write_bytes(sig_bytes)
        (td_path / "pk.der").write_bytes(pk_bytes)
        subprocess.check_call(
            ["openssl", "pkey", "-pubin", "-inform", "DER", "-in", str(td_path / "pk.der"), "-out", str(td_path / "pk.pem")],
            stderr=subprocess.DEVNULL,
        )
        res = subprocess.run(
            ["openssl", "dgst", "-sha256", "-verify", str(td_path / "pk.pem"), "-signature", str(td_path / "sig.bin"), str(td_path / "sd.bin")],
            capture_output=True, text=True,
        )
        if res.returncode != 0:
            raise AssertionError(f"v2 RSA signature verification failed: {res.stderr}")

        if expected_keystore and expected_keystore.is_file():
            ks_cert_pem = subprocess.check_output(
                ["openssl", "pkcs12", "-in", str(expected_keystore), "-passin", f"pass:{password}", "-nokeys", "-clcerts"],
                stderr=subprocess.DEVNULL,
            )
            ks_cert_der = subprocess.check_output(
                ["openssl", "x509", "-outform", "DER"],
                input=ks_cert_pem, stderr=subprocess.DEVNULL,
            )
            if hashlib.sha256(ks_cert_der).hexdigest() != cert_sha256:
                raise AssertionError("Signing certificate does not match keystore!")

    print("APK VERIFICATION PASSED:")
    print(f"  Package       : {axml_info['package']}")
    print(f"  Version       : {axml_info['versionName']} (versionCode={axml_info['versionCode']})")
    print(f"  Zipalign      : OK (resources.arsc 4-byte aligned, all STORED aligned: {len(unaligned) == 0})")
    print(f"  v1 Signature  : Verified OK ({sf_name} + RSA PKCS#7)")
    print(f"  v2 Signature  : Verified OK (alg=0x{sig_alg:04x}, sha256={cert_sha256[:16]}...)")


def main() -> None:
    parser = argparse.ArgumentParser(description="MediDetail Pro Android APK Packaging & Signing Tools")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_pkg = sub.add_parser("package", help="Package and 4-byte zipalign APK from assets + base")
    p_pkg.add_argument("--manifest-xml", type=Path, default=Path("android-build/AndroidManifest.xml"))
    p_pkg.add_argument("--base", type=Path, default=Path("android-build/base"))
    p_pkg.add_argument("--assets", type=Path, default=Path("android-build/assets"))
    p_pkg.add_argument("--out", type=Path, default=Path("android-build/bin/medidetail-aligned.apk"))

    p_sign = sub.add_parser("sign", help="Sign APK with v1 (JAR) + v2 (APK Signature Scheme v2)")
    p_sign.add_argument("--in", dest="in_apk", type=Path, required=True)
    p_sign.add_argument("--keystore", type=Path, default=Path("android-build/release.keystore"))
    p_sign.add_argument("--pass", dest="password", default="medidetail2026")
    p_sign.add_argument("--out", type=Path, required=True)
    p_sign.add_argument("--alias", default="MEDIDETA")

    p_ver = sub.add_parser("verify", help="Verify APK manifest, zipalign, v1 and v2 signatures")
    p_ver.add_argument("apk", type=Path)
    p_ver.add_argument("--keystore", type=Path, default=Path("android-build/release.keystore"))
    p_ver.add_argument("--pass", dest="password", default="medidetail2026")

    p_info = sub.add_parser("info", help="Show compiled AndroidManifest.xml metadata inside an APK")
    p_info.add_argument("apk", type=Path)

    args = parser.parse_args()
    if args.cmd == "package":
        cmd_package(args.manifest_xml, args.base, args.assets, args.out)
    elif args.cmd == "sign":
        cmd_sign(args.in_apk, args.keystore, args.password, args.out, args.alias)
    elif args.cmd == "verify":
        cmd_verify(args.apk, args.keystore, args.password)
    elif args.cmd == "info":
        with zipfile.ZipFile(args.apk, "r") as z:
            info = parse_axml_manifest_info(z.read("AndroidManifest.xml"))
            print(f"package={info['package']} versionCode={info['versionCode']} versionName={info['versionName']} entries={len(z.infolist())}")


if __name__ == "__main__":
    main()
