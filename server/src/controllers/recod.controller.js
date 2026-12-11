import MedicalRecord from '../models/MedicalRecord.js';
import Patient from '../models/Patient.js';
import Doctor from '../models/Doctor.js';
import Appointment from '../models/Appointment.js';

export const createRecord = async (req, res, next) => {
  try {
    const doctor = await Doctor.findOne({ user: req.user._id });
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor profile not found' });
    const { appointment, diagnosis, symptoms, prescription, tests, notes } = req.body;
    if (!appointment || !diagnosis) {
      return res.status(400).json({ success: false, message: 'Appointment and diagnosis are required' });
    }
    const appointmentDoc = await Appointment.findById(appointment);
    if (!appointmentDoc) return res.status(404).json({ success: false, message: 'Appointment not found' });
    if (String(appointmentDoc.doctor) !== String(doctor._id)) return res.status(403).json({ success: false, message: 'Access denied' });
    if (appointmentDoc.status !== 'completed') return res.status(400).json({ success: false, message: 'Medical records can be added only after appointment completion' });
    if (await MedicalRecord.findOne({ appointment: appointmentDoc._id })) {
      return res.status(409).json({ success: false, message: 'Medical record already exists for this appointment' });
    }
    const record = await MedicalRecord.create({
      patient: appointmentDoc.patient,
      doctor: doctor._id,
      appointment: appointmentDoc._id,
      diagnosis,
      symptoms: symptoms || [],
      prescription: prescription || [],
      tests: tests || [],
      notes,
    });
    res.status(201).json({ success: true, data: await record.populate(['patient', 'doctor']) });
  } catch (error) { next(error); }
};

const findPatient = async (identifier) => {
  if (/^[0-9a-fA-F]{24}$/.test(identifier)) {
    const byId = await Patient.findById(identifier);
    if (byId) return byId;
  }
  return Patient.findOne({ patientId: identifier });
};

export const getPatientRecords = async (req, res, next) => {
  try {
    const patient = await findPatient(req.params.patientId);
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });
    if (req.user.role === 'patient' && String(patient.user) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (req.user.role === 'doctor') {
      const doctor = await Doctor.findOne({ user: req.user._id });
      const treated = await Appointment.exists({ patient: patient._id, doctor: doctor?._id });
      if (!treated) return res.status(403).json({ success: false, message: 'Access denied' });
    }
    const records = await MedicalRecord.find({ patient: patient._id })
      .populate('doctor')
      .populate('appointment')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: records });
  } catch (error) { next(error); }
};

export const getRecord = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findById(req.params.id).populate('patient').populate('doctor').populate('appointment');
    if (!record) return res.status(404).json({ success: false, message: 'Medical record not found' });
    if (req.user.role === 'patient') {
      const patient = await Patient.findOne({ user: req.user._id });
      if (!patient || String(record.patient._id) !== String(patient._id)) return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (req.user.role === 'doctor') {
      const doctor = await Doctor.findOne({ user: req.user._id });
      if (!doctor || String(record.doctor._id) !== String(doctor._id)) return res.status(403).json({ success: false, message: 'Access denied' });
    }
    res.json({ success: true, data: record });
  } catch (error) { next(error); }
};

export const updateRecord = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findById(req.params.id);
    if (!record) return res.status(404).json({ success: false, message: 'Medical record not found' });
    const doctor = await Doctor.findOne({ user: req.user._id });
    if (!doctor || String(record.doctor) !== String(doctor._id)) return res.status(403).json({ success: false, message: 'Access denied' });
    const allowed = ['diagnosis', 'symptoms', 'prescription', 'tests', 'notes'];
    const updates = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
    const updated = await MedicalRecord.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    res.json({ success: true, data: updated });
  } catch (error) { next(error); }
};

export const deleteRecord = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findByIdAndDelete(req.params.id);
    if (!record) return res.status(404).json({ success: false, message: 'Medical record not found' });
    res.json({ success: true, message: 'Medical record deleted' });
  } catch (error) { next(error); }
};