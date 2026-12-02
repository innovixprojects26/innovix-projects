import mongoose from 'mongoose'
import {
  DEFAULT_PROGRAM_TEMPLATES,
  LEARNING_MODES,
  PLACEMENT_PAYMENT_TIMINGS,
  PLACEMENT_POLICIES,
  PROGRAM_APPLICATION_STATUSES,
  PROGRAM_BATCH_STATUSES,
  PROGRAM_CATEGORY_KEYS,
  PROGRAM_ENROLLMENT_STATUSES,
  PROGRAM_PAYMENT_STATUSES,
  PROGRAM_TYPES,
} from '../../shared/programs.js'

const { Schema, model } = mongoose

const trimmedText = (max, required = false) => ({ type: String, trim: true, maxlength: max, required })

const benefitSchema = new Schema({
  key: trimmedText(60, true),
  title: trimmedText(120, true),
  description: trimmedText(500),
  enabled: { type: Boolean, default: true },
}, { _id: false })

const domainConfigSchema = new Schema({
  domain: trimmedText(100, true),
  active: { type: Boolean, default: true },
  published: { type: Boolean, default: false },
  admissionsOpen: { type: Boolean, default: false },
  price: { type: Number, min: 0, max: 5000000, default: null },
  duration: trimmedText(80),
  description: trimmedText(2000),
  syllabus: { type: [String], default: [] },
}, { _id: false })

const placementConfigSchema = new Schema({
  enabled: { type: Boolean, default: false },
  fee: { type: Number, min: 0, max: 5000000, default: null },
  minFee: { type: Number, min: 0, max: 5000000, default: 0 },
  maxFee: { type: Number, min: 0, max: 5000000, default: 0 },
  policy: { type: String, enum: PLACEMENT_POLICIES, default: 'not_applicable' },
  paymentTiming: { type: String, enum: PLACEMENT_PAYMENT_TIMINGS, default: 'not_applicable' },
  eligibility: trimmedText(1000),
  resumePrep: { type: Boolean, default: false },
  mockInterviews: { type: Boolean, default: false },
  interviewPrep: { type: Boolean, default: false },
  jobGuidance: { type: Boolean, default: false },
  note: trimmedText(1000),
}, { _id: false })

const programCatalogSchema = new Schema({
  category: { type: String, enum: PROGRAM_CATEGORY_KEYS, unique: true, required: true },
  name: trimmedText(120, true),
  programType: { type: String, enum: PROGRAM_TYPES, required: true },
  learningMode: { type: String, enum: LEARNING_MODES, required: true },
  headline: trimmedText(300),
  description: trimmedText(3000),
  imageUrl: trimmedText(2000),
  duration: trimmedText(80),
  eligibility: trimmedText(1000),
  certificationInfo: trimmedText(1000),
  syllabus: { type: [String], default: [] },
  learningOutcomes: { type: [String], default: [] },
  benefits: { type: [benefitSchema], default: [] },
  baseFee: { type: Number, min: 0, max: 5000000, default: null },
  modeFee: { type: Number, min: 0, max: 5000000, default: 0 },
  discountAmount: { type: Number, min: 0, max: 5000000, default: 0 },
  taxPercent: { type: Number, min: 0, max: 100, default: 0 },
  placement: { type: placementConfigSchema, default: () => ({}) },
  domainConfigs: { type: [domainConfigSchema], default: [] },
  published: { type: Boolean, default: true },
  admissionsOpen: { type: Boolean, default: false },
  onlineEnrollmentEnabled: { type: Boolean, default: false },
  offlineEnrollmentEnabled: { type: Boolean, default: false },
  paymentsEnabled: { type: Boolean, default: false },
  enquiryOnly: { type: Boolean, default: true },
}, { timestamps: true })

export const ProgramCatalog = model('ProgramCatalog', programCatalogSchema)

const programBatchSchema = new Schema({
  programCategory: { type: String, enum: PROGRAM_CATEGORY_KEYS, required: true, index: true },
  domain: { ...trimmedText(100, true), index: true },
  name: trimmedText(160, true),
  code: { type: String, trim: true, uppercase: true, maxlength: 40, unique: true, required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  classTiming: trimmedText(120),
  duration: trimmedText(80),
  trainer: trimmedText(120, true),
  maxSeats: { type: Number, min: 1, max: 10000, required: true },
  enrollmentCount: { type: Number, default: 0, min: 0 },
  admissionOpenDate: Date,
  admissionCloseDate: Date,
  onlineClassLink: { type: String, trim: true, maxlength: 2000, select: false, default: '' },
  offlineLocation: trimmedText(500),
  status: { type: String, enum: PROGRAM_BATCH_STATUSES, default: 'Draft', index: true },
  active: { type: Boolean, default: true },
}, { timestamps: true })

programBatchSchema.index({ programCategory: 1, domain: 1, status: 1, active: 1 })
export const ProgramBatch = model('ProgramBatch', programBatchSchema)

const phoneFields = {
  phoneCountry: String,
  countryCode: String,
  phone: String,
  phoneInternational: String,
}

const programApplicationSchema = new Schema({
  category: { type: String, enum: ['online_course', 'offline_course', 'offline_internship'], required: true, index: true },
  programType: { type: String, enum: PROGRAM_TYPES, required: true },
  learningMode: { type: String, enum: LEARNING_MODES, required: true },
  domain: trimmedText(100, true),
  batch: { type: Schema.Types.ObjectId, ref: 'ProgramBatch' },
  student: { type: Schema.Types.ObjectId, ref: 'Student', index: true },
  studentName: trimmedText(120, true),
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  ...phoneFields,
  college: trimmedText(180),
  degreeCourse: trimmedText(160),
  studyYear: trimmedText(80),
  message: trimmedText(4000),
  isEnquiryOnly: { type: Boolean, default: true },
  placementOptIn: { type: Boolean, default: false },
  quotedSummary: {
    pricingConfigured: Boolean,
    baseFee: Number,
    placementRangeLabel: String,
    payableTotal: Number,
  },
  status: { type: String, enum: PROGRAM_APPLICATION_STATUSES, default: 'New', index: true },
  adminNote: trimmedText(1000),
}, { timestamps: true })

export const ProgramApplication = model('ProgramApplication', programApplicationSchema)

const programOfflinePaymentSchema = new Schema({
  accessSource: { type: String, enum: ['ADMIN_OFFLINE_PAYMENT'], required: true, immutable: true },
  status: { type: String, enum: ['Admin Verified'], required: true, immutable: true },
  amountPaise: { type: Number, min: 1, required: true, immutable: true },
  currency: { type: String, enum: ['INR'], default: 'INR', required: true, immutable: true },
  method: { type: String, enum: ['UPI', 'Bank Transfer', 'Cash'], required: true, immutable: true },
  transactionReference: { type: String, trim: true, maxlength: 160, immutable: true },
  paymentDate: { type: Date, required: true, immutable: true },
  approvedBy: { type: Schema.Types.ObjectId, ref: 'Admin', required: true, immutable: true },
  approvedAdminEmail: { type: String, trim: true, maxlength: 254, required: true, immutable: true },
  confirmedAt: { type: Date, required: true, immutable: true },
  idempotencyKey: { type: String, trim: true, maxlength: 80, required: true, immutable: true },
  internalNote: { type: String, trim: true, maxlength: 1000, select: false, immutable: true },
}, { timestamps: true })

const programAdminAccessGrantSchema = new Schema({
  accessSource: { type: String, enum: ['ADMIN_FREE_ACCESS', 'ADMIN_CUSTOM_PAYMENT', 'ADMIN_OFFLINE_PAYMENT'], required: true, immutable: true },
  active: { type: Boolean, default: true, required: true },
  agreedAmountPaise: { type: Number, min: 1, immutable: true },
  amountPaise: { type: Number, min: 1 },
  method: { type: String, enum: ['UPI', 'Bank Transfer', 'Cash'] },
  transactionReference: { type: String, trim: true, maxlength: 160 },
  paymentDate: Date,
  paymentStatus: { type: String, enum: ['Pending', 'Admin Verified', 'Free Approved'] },
  approvedBy: { type: Schema.Types.ObjectId, ref: 'Admin', required: true, immutable: true },
  approvedAt: { type: Date, required: true, immutable: true },
  confirmedBy: { type: Schema.Types.ObjectId, ref: 'Admin' },
  confirmedAt: Date,
  reason: { type: String, trim: true, maxlength: 500, immutable: true },
  idempotencyKey: { type: String, trim: true, maxlength: 80, required: true, immutable: true },
  revokedBy: { type: Schema.Types.ObjectId, ref: 'Admin' },
  revokedAt: Date,
  revokeReason: { type: String, trim: true, maxlength: 500 },
}, { timestamps: true })

const programAccessEventSchema = new Schema({
  action: { type: String, enum: ['OFFLINE_PAYMENT_CONFIRMED', 'FREE_ACCESS_GRANTED', 'CUSTOM_PAYMENT_AGREEMENT_SAVED', 'CUSTOM_PAYMENT_CONFIRMED', 'ACCESS_REVOKED', 'TEST_PAYMENT_VERIFIED'], required: true, immutable: true },
  accessSource: { type: String, enum: ['ADMIN_OFFLINE_PAYMENT', 'ADMIN_FREE_ACCESS', 'ADMIN_CUSTOM_PAYMENT', 'RAZORPAY_TEST'], immutable: true },
  admin: { type: Schema.Types.ObjectId, ref: 'Admin', immutable: true },
  amountPaise: { type: Number, min: 1, immutable: true },
  reason: { type: String, trim: true, maxlength: 500, immutable: true },
  occurredAt: { type: Date, default: Date.now, required: true, immutable: true },
}, { _id: false })

const programEnrollmentSchema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
  // Online internships stay strictly in BatchEnrollment; never duplicate them here.
  category: { type: String, enum: ['online_course', 'offline_course', 'offline_internship'], required: true, index: true },
  programType: { type: String, enum: PROGRAM_TYPES, required: true },
  learningMode: { type: String, enum: LEARNING_MODES, required: true },
  domain: { ...trimmedText(100, true), index: true },
  batch: { type: Schema.Types.ObjectId, ref: 'ProgramBatch', index: true },
  application: { type: Schema.Types.ObjectId, ref: 'ProgramApplication' },
  duration: trimmedText(80),
  classSchedule: trimmedText(200),
  trainerName: trimmedText(120),
  offlineLocation: trimmedText(500),
  attendanceSummary: {
    attendedSessions: { type: Number, default: 0, min: 0 },
    totalSessions: { type: Number, default: 0, min: 0 },
    note: trimmedText(300),
  },
  status: { type: String, enum: PROGRAM_ENROLLMENT_STATUSES, default: 'Pending Payment', index: true },
  paymentStatus: { type: String, enum: PROGRAM_PAYMENT_STATUSES, default: 'Not Paid' },
  learningAccessStatus: { type: String, enum: ['LOCKED', 'UNLOCKED'], default: 'LOCKED' },
  placementStatus: { type: String, enum: ['Not Applicable', 'Pending Policy Confirmation', 'Opted Out', 'Enrolled', 'In Progress', 'Completed'], default: 'Not Applicable' },
  placementOptIn: { type: Boolean, default: false },
  learningMaterials: {
    type: [{
      title: trimmedText(160, true),
      type: { type: String, enum: ['Document', 'Video', 'Repository', 'Assignment'], default: 'Document' },
      url: trimmedText(2000),
    }],
    default: [],
  },
  certificateStatus: { type: String, enum: ['Pending', 'Eligible', 'Issued'], default: 'Pending' },
  feeSnapshot: {
    baseFee: Number,
    modeFee: Number,
    placementFee: Number,
    discountAmount: Number,
    taxAmount: Number,
    totalPayablePaise: Number,
    currency: { type: String, enum: ['INR'], default: 'INR' },
  },
  testPayment: {
    type: new Schema({
      status: { type: String, enum: ['Creating', 'Pending', 'Paid'] },
      amount: Number,
      currency: { type: String, enum: ['INR'] },
      orderId: String,
      paymentId: String,
      verifiedAt: Date,
    }, { _id: false }),
    default: undefined,
  },
  offlinePayments: { type: [programOfflinePaymentSchema], default: undefined },
  adminAccessGrants: { type: [programAdminAccessGrantSchema], default: undefined },
  accessEvents: { type: [programAccessEventSchema], default: undefined },
}, { timestamps: true })

programEnrollmentSchema.index(
  { student: 1, category: 1, domain: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['Pending Payment', 'Enrolled'] } } }
)

export const ProgramEnrollment = model('ProgramEnrollment', programEnrollmentSchema)

/**
 * Ensures initial safe catalog templates exist without overwriting Admin edits.
 * Must only be invoked when RUN_STARTUP_INITIALIZATION === 'true' or in test harnesses.
 */
export async function ensureProgramCatalog() {
  await ProgramCatalog.init()
  const existing = new Set((await ProgramCatalog.find().select('category').lean()).map(item => item.category))
  const missing = PROGRAM_CATEGORY_KEYS.filter(key => !existing.has(key))
  if (missing.length) {
    await ProgramCatalog.bulkWrite(
      missing.map(key => ({
        updateOne: {
          filter: { category: key },
          update: { $setOnInsert: DEFAULT_PROGRAM_TEMPLATES[key] },
          upsert: true,
        },
      }))
    )
  }
}

export async function initializeProgramModels() {
  await Promise.all([ProgramCatalog, ProgramBatch, ProgramApplication, ProgramEnrollment].map(Model => Model.init()))
  await ensureProgramCatalog()
}
