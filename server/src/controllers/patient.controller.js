import User from '../models/User.js';
import Patient from '../models/Patient.js';
import Appointment from '../models/Appointment.js';
import MedicalRecord from '../models/MedicalRecord.js';

const pagination = (req) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const createPatient = async (req, res, next) => {
  try {
    const { name, email, username, password, phone, dateOfBirth, gender, bloodGroup, address, emergencyContact, allergies } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email and password are required' });
    }
    if (await User.findOne({ $or: [{ email: email.toLowerCase() }, ...(username ? [{ username }] : [])] })) {
      return res.status(400).json({ success: false, message: 'Email or username already used' });
    }
    const user = await User.create({ name, email, username, password, phone, role: 'patient' });
    const patient = await Patient.create({ user: user._id, dateOfBirth, gender, bloodGroup, address, emergencyContact, allergies });
    res.status(201).json({ success: true, data: await patient.populate('user', '-password') });
  } catch (error) { next(error); }
};

export const listPatients = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req);
    const [patients, total] = await Promise.all([
      Patient.find().populate('user', 'name email username phone isActive').sort({ createdAt: -1 }).skip(skip).limit(limit),
      Patient.countDocuments(),
    ]);
    res.json({ success: true, data: patients, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
};

export const searchPatients = async (req, res, next) => {
  try {
    const q = req.query.q?.trim();
    if (!q) return res.status(400).json({ success: false, message: 'q is required' });
    const regex = new RegExp(escapeRegex(q), 'i');
    const users = await User.find({ role: 'patient', $or: [{ name: regex }, { phone: regex }, { email: regex }] }).select('_id');
    const patients = await Patient.find({
      $or: [{ patientId: regex }, { user: { $in: users.map((user) => user._id) } }],
    }).populate('user', 'name email username phone isActive');
    res.json({ success: true, data: patients });
  } catch (error) { next(error); }
};

export const getPatient = async (req, res, next) => {
  try {
    const patient = await Patient.findById(req.params.id).populate('user', '-password');
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });
    if (req.user.role === 'patient' && String(patient.user._id) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    res.json({ success: true, data: patient });
  } catch (error) { next(error); }
};

export const updatePatient = async (req, res, next) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });
    if (req.user.role === 'patient' && String(patient.user) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    const allowed = ['dateOfBirth', 'gender', 'bloodGroup', 'address', 'emergencyContact', 'allergies'];
    const updates = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
    if (req.body.name || req.body.email || req.body.username || req.body.phone) {
      const userUpdates = Object.fromEntries(Object.entries(req.body).filter(([key]) => ['name', 'email', 'username', 'phone'].includes(key)));
      await User.findByIdAndUpdate(patient.user, userUpdates, { runValidators: true });
    }
    const updated = await Patient.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }).populate('user', '-password');
    res.json({ success: true, data: updated });
  } catch (error) { next(error); }
};

export const deletePatient = async (req, res, next) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });
    await Promise.all([
      Appointment.deleteMany({ patient: patient._id }),
      MedicalRecord.deleteMany({ patient: patient._id }),
      User.deleteOne({ _id: patient.user }),
      patient.deleteOne(),
    ]);
    res.json({ success: true, message: 'Patient deleted' });
  } catch (error) { next(error); }
};

export const getPatientDashboard = async (req, res, next) => {
  try {
    const patient = await Patient.findOne({ user: req.user._id });
    if (!patient) return res.status(404).json({ success: false, message: 'Patient profile not found' });
    const now = new Date();
    const [upcoming, recentAppointments, recentRecords] = await Promise.all([
      Appointment.find({ patient: patient._id, date: { $gte: now }, status: { $in: ['pending', 'confirmed'] } }).populate('doctor').sort({ date: 1 }).limit(5),
      Appointment.find({ patient: patient._id }).populate('doctor').sort({ date: -1 }).limit(5),
      MedicalRecord.find({ patient: patient._id }).populate('doctor').sort({ createdAt: -1 }).limit(5),
    ]);
    res.json({ success: true, data: { patient, upcoming, recentAppointments, recentRecords } });
  } catch (error) { next(error); }
};