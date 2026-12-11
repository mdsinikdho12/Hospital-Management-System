import Appointment from '../models/Appointment.js';
import Patient from '../models/Patient.js';
import Doctor from '../models/Doctor.js';

const pagination = (req) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
};

const normalizeDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const bookAppointment = async (req, res, next) => {
  try {
    const { doctor: doctorId, date: dateValue, timeSlot, reason } = req.body;
    if (!doctorId || !dateValue || !timeSlot) {
      return res.status(400).json({ success: false, message: 'Doctor, date and timeSlot are required' });
    }
    const date = normalizeDate(dateValue);
    if (!date) return res.status(400).json({ success: false, message: 'Invalid date format. Use YYYY-MM-DD' });
    const patient = await Patient.findOne({ user: req.user._id });
    if (!patient) return res.status(404).json({ success: false, message: 'Patient profile not found' });
    const doctor = await Doctor.findById(doctorId);
    if (!doctor || doctor.status !== 'active') return res.status(400).json({ success: false, message: 'Doctor is unavailable' });
    const existing = await Appointment.findOne({ doctor: doctor._id, date, timeSlot, status: { $nin: ['cancelled', 'rejected'] } });
    if (existing) return res.status(409).json({ success: false, message: 'Slot already booked' });
    const appointment = await Appointment.create({ patient: patient._id, doctor: doctor._id, date, timeSlot, reason });
    res.status(201).json({ success: true, data: appointment });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: 'Slot already booked' });
    next(error);
  }
};

export const listAppointments = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req);
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.doctor) filter.doctor = req.query.doctor;
    if (req.query.patient) filter.patient = req.query.patient;
    if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) filter.date.$gte = normalizeDate(req.query.from);
      if (req.query.to) filter.date.$lte = normalizeDate(req.query.to);
    }
    const [appointments, total] = await Promise.all([
      Appointment.find(filter).populate('patient').populate({ path: 'doctor', populate: { path: 'user', select: 'name email' } }).sort({ date: -1 }).skip(skip).limit(limit),
      Appointment.countDocuments(filter),
    ]);
    res.json({ success: true, data: appointments, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
};

export const myAppointments = async (req, res, next) => {
  try {
    const patient = await Patient.findOne({ user: req.user._id });
    if (!patient) return res.status(404).json({ success: false, message: 'Patient profile not found' });
    const { page, limit, skip } = pagination(req);
    const filter = { patient: patient._id };
    if (req.query.status) filter.status = req.query.status;
    const [appointments, total] = await Promise.all([
      Appointment.find(filter).populate({ path: 'doctor', populate: { path: 'user', select: 'name email' } }).sort({ date: -1 }).skip(skip).limit(limit),
      Appointment.countDocuments(filter),
    ]);
    res.json({ success: true, data: appointments, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
};

export const doctorAppointments = async (req, res, next) => {
  try {
    const doctor = await Doctor.findOne({ user: req.user._id });
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor profile not found' });
    const filter = { doctor: doctor._id };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.date) {
      const date = normalizeDate(req.query.date);
      if (!date) return res.status(400).json({ success: false, message: 'Invalid date' });
      filter.date = date;
    }
    const appointments = await Appointment.find(filter).populate({ path: 'patient', populate: { path: 'user', select: 'name email phone' } }).sort({ date: 1, timeSlot: 1 });
    res.json({ success: true, data: appointments });
  } catch (error) { next(error); }
};

export const getAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id).populate('patient').populate({ path: 'doctor', populate: { path: 'user', select: 'name email' } });
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });
    if (req.user.role === 'patient') {
      const patient = await Patient.findOne({ user: req.user._id });
      if (!patient || String(appointment.patient._id) !== String(patient._id)) return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (req.user.role === 'doctor') {
      const doctor = await Doctor.findOne({ user: req.user._id });
      if (!doctor || String(appointment.doctor._id) !== String(doctor._id)) return res.status(403).json({ success: false, message: 'Access denied' });
    }
    res.json({ success: true, data: appointment });
  } catch (error) { next(error); }
};

export const updateAppointmentStatus = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });
    if (req.user.role === 'doctor') {
      const doctor = await Doctor.findOne({ user: req.user._id });
      if (!doctor || String(appointment.doctor) !== String(doctor._id)) return res.status(403).json({ success: false, message: 'Access denied' });
    }
    const { status } = req.body;
    const allowed = {
      pending: ['confirmed', 'rejected'],
      confirmed: ['completed', 'cancelled'],
    };
    if (!allowed[appointment.status]?.includes(status)) {
      return res.status(400).json({ success: false, message: `Cannot change status from ${appointment.status} to ${status}` });
    }
    appointment.status = status;
    await appointment.save();
    res.json({ success: true, data: appointment });
  } catch (error) { next(error); }
};

export const cancelAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });
    if (req.user.role === 'patient') {
      const patient = await Patient.findOne({ user: req.user._id });
      if (!patient || String(appointment.patient) !== String(patient._id)) return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (!['pending', 'confirmed'].includes(appointment.status)) {
      return res.status(400).json({ success: false, message: 'Appointment cannot be cancelled in its current status' });
    }
    appointment.status = 'cancelled';
    await appointment.save();
    res.json({ success: true, data: appointment });
  } catch (error) { next(error); }
};