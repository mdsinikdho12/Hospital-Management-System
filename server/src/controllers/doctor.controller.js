import User from '../models/User.js';
import Doctor from '../models/Doctor.js';
import Patient from '../models/Patient.js';
import Appointment from '../models/Appointment.js';

const pagination = (req) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
};

const timeToMinutes = (time) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const minutesToTime = (minutes) => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
};

export const createDoctor = async (req, res, next) => {
  try {
    const { name, email, username, password, phone, specialization, qualification, experienceYears, consultationFee, schedule } = req.body;
    if (!name || !email || !password || !specialization) {
      return res.status(400).json({ success: false, message: 'Name, email, password and specialization are required' });
    }
    if (await User.findOne({ $or: [{ email: email.toLowerCase() }, ...(username ? [{ username }] : [])] })) {
      return res.status(400).json({ success: false, message: 'Email or username already used' });
    }
    const user = await User.create({ name, email, username, password, phone, role: 'doctor' });
    const doctor = await Doctor.create({ user: user._id, specialization, qualification, experienceYears, consultationFee, schedule });
    res.status(201).json({ success: true, data: await doctor.populate('user', '-password') });
  } catch (error) { next(error); }
};

export const listDoctors = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req);
    const filter = {};
    if (req.query.specialization) filter.specialization = new RegExp(req.query.specialization, 'i');
    if (req.query.status) filter.status = req.query.status;
    const [doctors, total] = await Promise.all([
      Doctor.find(filter).populate('user', 'name email username phone isActive').sort({ createdAt: -1 }).skip(skip).limit(limit),
      Doctor.countDocuments(filter),
    ]);
    res.json({ success: true, data: doctors, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
};

export const getDoctor = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id).populate('user', 'name email username phone isActive');
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });
    res.json({ success: true, data: doctor });
  } catch (error) { next(error); }
};

export const updateDoctor = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });
    if (req.user.role === 'doctor' && String(doctor.user) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    const allowed = req.user.role === 'admin'
      ? ['specialization', 'qualification', 'experienceYears', 'consultationFee', 'schedule', 'status']
      : ['specialization', 'qualification', 'experienceYears', 'consultationFee', 'schedule'];
    const updates = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
    const updated = await Doctor.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }).populate('user', '-password');
    res.json({ success: true, data: updated });
  } catch (error) { next(error); }
};

export const deleteDoctor = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });
    await Promise.all([User.deleteOne({ _id: doctor.user }), doctor.deleteOne()]);
    res.json({ success: true, message: 'Doctor deleted' });
  } catch (error) { next(error); }
};

export const getAvailableSlots = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });
    if (!req.query.date) return res.status(400).json({ success: false, message: 'date is required' });
    const date = new Date(`${req.query.date}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) return res.status(400).json({ success: false, message: 'Invalid date' });
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const schedule = doctor.schedule.find((item) => item.day === days[date.getUTCDay()]);
    if (!schedule) return res.json({ success: true, data: [] });

    const slots = [];
    for (let current = timeToMinutes(schedule.startTime); current + schedule.slotDuration <= timeToMinutes(schedule.endTime); current += schedule.slotDuration) {
      slots.push(`${minutesToTime(current)}-${minutesToTime(current + schedule.slotDuration)}`);
    }
    const booked = await Appointment.find({
      doctor: doctor._id,
      date,
      status: { $nin: ['cancelled', 'rejected'] },
    }).distinct('timeSlot');
    res.json({ success: true, data: slots.filter((slot) => !booked.includes(slot)) });
  } catch (error) { next(error); }
};

export const getDoctorDashboard = async (req, res, next) => {
  try {
    const doctor = await Doctor.findOne({ user: req.user._id });
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor profile not found' });
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const [todayAppointments, totalAppointments, patientIds] = await Promise.all([
      Appointment.countDocuments({ doctor: doctor._id, date: { $gte: today, $lt: tomorrow }, status: { $ne: 'cancelled' } }),
      Appointment.countDocuments({ doctor: doctor._id }),
      Appointment.distinct('patient', { doctor: doctor._id }),
    ]);
    res.json({ success: true, data: { doctor, todayAppointments, totalAppointments, patientCount: patientIds.length } });
  } catch (error) { next(error); }
};