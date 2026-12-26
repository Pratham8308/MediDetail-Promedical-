import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type {
  ClinicalTrial,
  DetailingSlide,
  ProductDetailItem,
  SampleDispensed,
} from '../types/index.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const doctors = pgTable(
  'doctors',
  {
    id: serial('id').primaryKey(),
    externalId: text('external_id').notNull(),
    userUid: text('user_uid')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    qualifications: text('qualifications'),
    specialty: text('specialty'),
    clinicName: text('clinic_name').notNull(),
    address: text('address').notNull(),
    city: text('city').notNull(),
    taluka: text('taluka'),
    territory: text('territory'),
    district: text('district'),
    landmark: text('landmark'),
    pincode: text('pincode'),
    latitude: doublePrecision('latitude').notNull().default(0),
    longitude: doublePrecision('longitude').notNull().default(0),
    mobileNumber: text('mobile_number').notNull().default(''),
    tier: text('tier'),
    visitingHours: text('visiting_hours').notNull().default(''),
    preferredVisitSlot: text('preferred_visit_slot').notNull().default('Morning'),
    preferredProducts: jsonb('preferred_products').$type<string[]>().notNull().default([]),
    notes: text('notes'),
    avatarUrl: text('avatar_url'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('doctors_user_external_idx').on(table.userUid, table.externalId)]
);

export const products = pgTable(
  'products',
  {
    id: serial('id').primaryKey(),
    externalId: text('external_id').notNull(),
    userUid: text('user_uid')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    brandName: text('brand_name').notNull(),
    genericName: text('generic_name').notNull(),
    category: text('category').notNull(),
    dosageForm: text('dosage_form').notNull(),
    strength: text('strength').notNull(),
    packSize: text('pack_size').notNull(),
    mrp: text('mrp').notNull(),
    imageUrl: text('image_url'),
    fallbackGradient: text('fallback_gradient'),
    indications: jsonb('indications').$type<string[]>().notNull().default([]),
    mechanismOfAction: text('mechanism_of_action').notNull().default(''),
    contraindications: jsonb('contraindications').$type<string[]>().notNull().default([]),
    keyBenefits: jsonb('key_benefits').$type<string[]>().notNull().default([]),
    dosageInstructions: text('dosage_instructions').notNull().default(''),
    clinicalTrials: jsonb('clinical_trials').$type<ClinicalTrial[]>().notNull().default([]),
    slides: jsonb('slides').$type<DetailingSlide[]>().notNull().default([]),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('products_user_external_idx').on(table.userUid, table.externalId)]
);

export const visits = pgTable(
  'visits',
  {
    id: serial('id').primaryKey(),
    externalId: text('external_id').notNull(),
    userUid: text('user_uid')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    doctorId: text('doctor_id').notNull(),
    doctorName: text('doctor_name').notNull(),
    clinicName: text('clinic_name').notNull(),
    clinicAddress: text('clinic_address').notNull(),
    date: text('date').notNull(),
    checkInTime: text('check_in_time').notNull(),
    checkOutTime: text('check_out_time'),
    durationSeconds: integer('duration_seconds').notNull().default(0),
    repLatitude: doublePrecision('rep_latitude').notNull().default(0),
    repLongitude: doublePrecision('rep_longitude').notNull().default(0),
    clinicLatitude: doublePrecision('clinic_latitude').notNull().default(0),
    clinicLongitude: doublePrecision('clinic_longitude').notNull().default(0),
    distanceMeters: doublePrecision('distance_meters').notNull().default(0),
    isLocationVerified: boolean('is_location_verified').notNull().default(true),
    productsDetailed: jsonb('products_detailed').$type<ProductDetailItem[]>().notNull().default([]),
    samplesDistributed: jsonb('samples_distributed').$type<SampleDispensed[]>().notNull().default([]),
    detailingNotes: text('detailing_notes').notNull().default(''),
    doctorSignature: text('doctor_signature'),
    status: text('status').notNull().default('Completed'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('visits_user_external_idx').on(table.userUid, table.externalId)]
);

export const usersRelations = relations(users, ({ many }) => ({
  doctors: many(doctors),
  products: many(products),
  visits: many(visits),
}));

export const doctorsRelations = relations(doctors, ({ one }) => ({
  owner: one(users, {
    fields: [doctors.userUid],
    references: [users.uid],
  }),
}));

export const productsRelations = relations(products, ({ one }) => ({
  owner: one(users, {
    fields: [products.userUid],
    references: [users.uid],
  }),
}));

export const visitsRelations = relations(visits, ({ one }) => ({
  owner: one(users, {
    fields: [visits.userUid],
    references: [users.uid],
  }),
}));
