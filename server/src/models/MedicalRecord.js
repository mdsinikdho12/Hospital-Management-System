import mongoose from 'mongoose';

const medicalRecordSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
    },
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      required: true,
    },
    diagnosis: {
      type: String,
      required: true,
    },
    symptoms: {
      type: [String],
      required: true,
    },
    prescription: [
      {
        medicine: String,
        dosage: String,
        duration: String,
      },
    ],
    tests: [String],
    notes: String,
  },
  { timestamps: true },
);

export default mongoose.model('MedicalRecord', medicalRecordSchema);
