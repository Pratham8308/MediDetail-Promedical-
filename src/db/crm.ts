import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { doctors, products, visits } from './schema.ts';
import type { Doctor, MedicalProduct, VisitLog } from '../types/index.ts';

function toDoctorDTO(row: typeof doctors.$inferSelect): Doctor {
  return {
    id: row.externalId,
    name: row.name,
    qualifications: row.qualifications ?? undefined,
    specialty: row.specialty ?? undefined,
    clinicName: row.clinicName,
    address: row.address,
    city: row.city,
    taluka: row.taluka ?? undefined,
    territory: row.territory ?? undefined,
    district: row.district ?? undefined,
    landmark: row.landmark ?? undefined,
    pincode: row.pincode ?? undefined,
    latitude: row.latitude,
    longitude: row.longitude,
    mobileNumber: row.mobileNumber,
    tier: (row.tier as Doctor['tier']) ?? undefined,
    visitingHours: row.visitingHours,
    preferredVisitSlot: (row.preferredVisitSlot as Doctor['preferredVisitSlot']) || 'Morning',
    preferredProducts: Array.isArray(row.preferredProducts) ? row.preferredProducts : [],
    notes: row.notes ?? undefined,
    avatarUrl: row.avatarUrl ?? undefined,
  };
}

function toProductDTO(row: typeof products.$inferSelect): MedicalProduct {
  return {
    id: row.externalId,
    brandName: row.brandName,
    genericName: row.genericName,
    category: row.category as MedicalProduct['category'],
    dosageForm: row.dosageForm as MedicalProduct['dosageForm'],
    strength: row.strength,
    packSize: row.packSize,
    mrp: row.mrp,
    imageUrl: row.imageUrl ?? undefined,
    fallbackGradient: row.fallbackGradient ?? undefined,
    indications: Array.isArray(row.indications) ? row.indications : [],
    mechanismOfAction: row.mechanismOfAction,
    contraindications: Array.isArray(row.contraindications) ? row.contraindications : [],
    keyBenefits: Array.isArray(row.keyBenefits) ? row.keyBenefits : [],
    dosageInstructions: row.dosageInstructions,
    clinicalTrials: Array.isArray(row.clinicalTrials) ? row.clinicalTrials : [],
    slides: Array.isArray(row.slides) ? row.slides : [],
  };
}

function toVisitDTO(row: typeof visits.$inferSelect): VisitLog {
  return {
    id: row.externalId,
    doctorId: row.doctorId,
    doctorName: row.doctorName,
    clinicName: row.clinicName,
    clinicAddress: row.clinicAddress,
    date: row.date,
    checkInTime: row.checkInTime,
    checkOutTime: row.checkOutTime ?? undefined,
    durationSeconds: row.durationSeconds,
    repLatitude: row.repLatitude,
    repLongitude: row.repLongitude,
    clinicLatitude: row.clinicLatitude,
    clinicLongitude: row.clinicLongitude,
    distanceMeters: row.distanceMeters,
    isLocationVerified: row.isLocationVerified,
    productsDetailed: Array.isArray(row.productsDetailed) ? row.productsDetailed : [],
    samplesDistributed: Array.isArray(row.samplesDistributed) ? row.samplesDistributed : [],
    detailingNotes: row.detailingNotes,
    doctorSignature: row.doctorSignature ?? undefined,
    status: (row.status as VisitLog['status']) || 'Completed',
  };
}

function buildDoctorInsert(userUid: string, doc: Doctor) {
  return {
    externalId: doc.id,
    userUid,
    name: doc.name,
    qualifications: doc.qualifications ?? null,
    specialty: doc.specialty ?? null,
    clinicName: doc.clinicName || '',
    address: doc.address || '',
    city: doc.city || '',
    taluka: doc.taluka ?? null,
    territory: doc.territory ?? null,
    district: doc.district ?? null,
    landmark: doc.landmark ?? null,
    pincode: doc.pincode ?? null,
    latitude: Number.isFinite(doc.latitude) ? doc.latitude : 0,
    longitude: Number.isFinite(doc.longitude) ? doc.longitude : 0,
    mobileNumber: doc.mobileNumber || '',
    tier: doc.tier ?? null,
    visitingHours: doc.visitingHours || '',
    preferredVisitSlot: doc.preferredVisitSlot || 'Morning',
    preferredProducts: Array.isArray(doc.preferredProducts) ? doc.preferredProducts : [],
    notes: doc.notes ?? null,
    avatarUrl: doc.avatarUrl ?? null,
    updatedAt: new Date(),
  };
}

function buildProductInsert(userUid: string, prod: MedicalProduct) {
  return {
    externalId: prod.id,
    userUid,
    brandName: prod.brandName,
    genericName: prod.genericName,
    category: prod.category,
    dosageForm: prod.dosageForm,
    strength: prod.strength,
    packSize: prod.packSize,
    mrp: prod.mrp,
    imageUrl: prod.imageUrl ?? null,
    fallbackGradient: prod.fallbackGradient ?? null,
    indications: Array.isArray(prod.indications) ? prod.indications : [],
    mechanismOfAction: prod.mechanismOfAction || '',
    contraindications: Array.isArray(prod.contraindications) ? prod.contraindications : [],
    keyBenefits: Array.isArray(prod.keyBenefits) ? prod.keyBenefits : [],
    dosageInstructions: prod.dosageInstructions || '',
    clinicalTrials: Array.isArray(prod.clinicalTrials) ? prod.clinicalTrials : [],
    slides: Array.isArray(prod.slides) ? prod.slides : [],
    updatedAt: new Date(),
  };
}

function buildVisitInsert(userUid: string, visit: VisitLog) {
  return {
    externalId: visit.id,
    userUid,
    doctorId: visit.doctorId,
    doctorName: visit.doctorName,
    clinicName: visit.clinicName,
    clinicAddress: visit.clinicAddress,
    date: visit.date,
    checkInTime: visit.checkInTime,
    checkOutTime: visit.checkOutTime ?? null,
    durationSeconds: Number.isFinite(visit.durationSeconds) ? Math.round(visit.durationSeconds) : 0,
    repLatitude: Number.isFinite(visit.repLatitude) ? visit.repLatitude : 0,
    repLongitude: Number.isFinite(visit.repLongitude) ? visit.repLongitude : 0,
    clinicLatitude: Number.isFinite(visit.clinicLatitude) ? visit.clinicLatitude : 0,
    clinicLongitude: Number.isFinite(visit.clinicLongitude) ? visit.clinicLongitude : 0,
    distanceMeters: Number.isFinite(visit.distanceMeters) ? visit.distanceMeters : 0,
    isLocationVerified: Boolean(visit.isLocationVerified),
    productsDetailed: Array.isArray(visit.productsDetailed) ? visit.productsDetailed : [],
    samplesDistributed: Array.isArray(visit.samplesDistributed) ? visit.samplesDistributed : [],
    detailingNotes: visit.detailingNotes || '',
    doctorSignature: visit.doctorSignature ?? null,
    status: visit.status || 'Completed',
  };
}

export async function getUserCrmData(userUid: string) {
  try {
    const [doctorRows, productRows, visitRows] = await Promise.all([
      db.select().from(doctors).where(eq(doctors.userUid, userUid)).orderBy(desc(doctors.id)),
      db.select().from(products).where(eq(products.userUid, userUid)).orderBy(desc(products.id)),
      db.select().from(visits).where(eq(visits.userUid, userUid)).orderBy(desc(visits.id)),
    ]);

    return {
      doctors: doctorRows.map(toDoctorDTO),
      products: productRows.map(toProductDTO),
      visits: visitRows.map(toVisitDTO),
    };
  } catch (error) {
    console.error('Database query failed in getUserCrmData:', error);
    throw new Error('Unable to load records. Please try again later.', { cause: error });
  }
}

export async function upsertDoctor(userUid: string, doc: Doctor): Promise<Doctor> {
  try {
    const values = buildDoctorInsert(userUid, doc);
    const [row] = await db
      .insert(doctors)
      .values(values)
      .onConflictDoUpdate({
        target: [doctors.userUid, doctors.externalId],
        set: {
          name: values.name,
          qualifications: values.qualifications,
          specialty: values.specialty,
          clinicName: values.clinicName,
          address: values.address,
          city: values.city,
          taluka: values.taluka,
          territory: values.territory,
          district: values.district,
          landmark: values.landmark,
          pincode: values.pincode,
          latitude: values.latitude,
          longitude: values.longitude,
          mobileNumber: values.mobileNumber,
          tier: values.tier,
          visitingHours: values.visitingHours,
          preferredVisitSlot: values.preferredVisitSlot,
          preferredProducts: values.preferredProducts,
          notes: values.notes,
          avatarUrl: values.avatarUrl,
          updatedAt: new Date(),
        },
      })
      .returning();

    return toDoctorDTO(row);
  } catch (error) {
    console.error('Database query failed in upsertDoctor:', error);
    throw new Error('Unable to save doctor record. Please try again later.', { cause: error });
  }
}

export async function deleteDoctor(userUid: string, externalId: string) {
  try {
    await db
      .delete(doctors)
      .where(and(eq(doctors.userUid, userUid), eq(doctors.externalId, externalId)));
  } catch (error) {
    console.error('Database query failed in deleteDoctor:', error);
    throw new Error('Unable to delete doctor record. Please try again later.', { cause: error });
  }
}

export async function bulkSaveDoctors(userUid: string, list: Doctor[], replaceAll: boolean) {
  try {
    await db.transaction(async (tx) => {
      if (replaceAll) {
        await tx.delete(doctors).where(eq(doctors.userUid, userUid));
      }
      const chunkSize = 50;
      for (let i = 0; i < list.length; i += chunkSize) {
        const chunk = list.slice(i, i + chunkSize).map((doc) => buildDoctorInsert(userUid, doc));
        if (chunk.length === 0) continue;
        await tx
          .insert(doctors)
          .values(chunk)
          .onConflictDoUpdate({
            target: [doctors.userUid, doctors.externalId],
            set: {
              name: sql`excluded.name`,
              qualifications: sql`excluded.qualifications`,
              specialty: sql`excluded.specialty`,
              clinicName: sql`excluded.clinic_name`,
              address: sql`excluded.address`,
              city: sql`excluded.city`,
              taluka: sql`excluded.taluka`,
              territory: sql`excluded.territory`,
              district: sql`excluded.district`,
              landmark: sql`excluded.landmark`,
              pincode: sql`excluded.pincode`,
              latitude: sql`excluded.latitude`,
              longitude: sql`excluded.longitude`,
              mobileNumber: sql`excluded.mobile_number`,
              tier: sql`excluded.tier`,
              visitingHours: sql`excluded.visiting_hours`,
              preferredVisitSlot: sql`excluded.preferred_visit_slot`,
              preferredProducts: sql`excluded.preferred_products`,
              notes: sql`excluded.notes`,
              avatarUrl: sql`excluded.avatar_url`,
              updatedAt: new Date(),
            },
          });
      }
    });
  } catch (error) {
    console.error('Database query failed in bulkSaveDoctors:', error);
    throw new Error('Unable to import doctor records. Please try again later.', { cause: error });
  }
}

export async function upsertProduct(userUid: string, prod: MedicalProduct): Promise<MedicalProduct> {
  try {
    const values = buildProductInsert(userUid, prod);
    const [row] = await db
      .insert(products)
      .values(values)
      .onConflictDoUpdate({
        target: [products.userUid, products.externalId],
        set: {
          brandName: values.brandName,
          genericName: values.genericName,
          category: values.category,
          dosageForm: values.dosageForm,
          strength: values.strength,
          packSize: values.packSize,
          mrp: values.mrp,
          imageUrl: values.imageUrl,
          fallbackGradient: values.fallbackGradient,
          indications: values.indications,
          mechanismOfAction: values.mechanismOfAction,
          contraindications: values.contraindications,
          keyBenefits: values.keyBenefits,
          dosageInstructions: values.dosageInstructions,
          clinicalTrials: values.clinicalTrials,
          slides: values.slides,
          updatedAt: new Date(),
        },
      })
      .returning();

    return toProductDTO(row);
  } catch (error) {
    console.error('Database query failed in upsertProduct:', error);
    throw new Error('Unable to save product record. Please try again later.', { cause: error });
  }
}

export async function deleteProduct(userUid: string, externalId: string) {
  try {
    await db
      .delete(products)
      .where(and(eq(products.userUid, userUid), eq(products.externalId, externalId)));
  } catch (error) {
    console.error('Database query failed in deleteProduct:', error);
    throw new Error('Unable to delete product record. Please try again later.', { cause: error });
  }
}

export async function createVisit(userUid: string, visit: VisitLog): Promise<VisitLog> {
  try {
    const values = buildVisitInsert(userUid, visit);
    const [row] = await db
      .insert(visits)
      .values(values)
      .onConflictDoUpdate({
        target: [visits.userUid, visits.externalId],
        set: {
          doctorId: values.doctorId,
          doctorName: values.doctorName,
          clinicName: values.clinicName,
          clinicAddress: values.clinicAddress,
          date: values.date,
          checkInTime: values.checkInTime,
          checkOutTime: values.checkOutTime,
          durationSeconds: values.durationSeconds,
          repLatitude: values.repLatitude,
          repLongitude: values.repLongitude,
          clinicLatitude: values.clinicLatitude,
          clinicLongitude: values.clinicLongitude,
          distanceMeters: values.distanceMeters,
          isLocationVerified: values.isLocationVerified,
          productsDetailed: values.productsDetailed,
          samplesDistributed: values.samplesDistributed,
          detailingNotes: values.detailingNotes,
          doctorSignature: values.doctorSignature,
          status: values.status,
        },
      })
      .returning();

    return toVisitDTO(row);
  } catch (error) {
    console.error('Database query failed in createVisit:', error);
    throw new Error('Unable to save visit log. Please try again later.', { cause: error });
  }
}

export async function replaceAllUserCrmData(
  userUid: string,
  payload: { doctors: Doctor[]; products: MedicalProduct[]; visits: VisitLog[] }
) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(visits).where(eq(visits.userUid, userUid));
      await tx.delete(products).where(eq(products.userUid, userUid));
      await tx.delete(doctors).where(eq(doctors.userUid, userUid));

      const docRows = payload.doctors.map((d) => buildDoctorInsert(userUid, d));
      for (let i = 0; i < docRows.length; i += 50) {
        await tx
          .insert(doctors)
          .values(docRows.slice(i, i + 50))
          .onConflictDoNothing();
      }

      const prodRows = payload.products.map((p) => buildProductInsert(userUid, p));
      for (let i = 0; i < prodRows.length; i += 25) {
        await tx
          .insert(products)
          .values(prodRows.slice(i, i + 25))
          .onConflictDoNothing();
      }

      const visitRows = payload.visits.map((v) => buildVisitInsert(userUid, v));
      for (let i = 0; i < visitRows.length; i += 50) {
        await tx
          .insert(visits)
          .values(visitRows.slice(i, i + 50))
          .onConflictDoNothing();
      }
    });
  } catch (error) {
    console.error('Database query failed in replaceAllUserCrmData:', error);
    throw new Error('Unable to synchronize CRM records. Please try again later.', { cause: error });
  }
}
