import mongoose from 'mongoose';
import Counter from './Counter.js';

const emergencyContactSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true },
    phone: { type: String, trim: true },
  },
  { _id: false },
);

const patientSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    patientId: {
      type: String,
      unique: true,
      immutable: true,
    },
    dateOfBirth: Date,
    gender: String,
    bloodGroup: String,
    address: { type: String, trim: true },
    emergencyContact: emergencyContactSchema,
    allergies: [{ type: String, trim: true }],
  },
  { timestamps: true },
);

patientSchema.pre('validate', async function () {
  if (this.patientId) return;

  const counter = await Counter.findOneAndUpdate(
    { _id: 'patientId' },
    { $inc: { sequence: 1 } },
    { new: true, upsert: true },
  );

  this.patientId = `PAT-${String(counter.sequence).padStart(6, '0')}`;
});

export default mongoose.model('Patient', patientSchema);
