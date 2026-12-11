import mongoose from 'mongoose';
import Patient from '../models/Patient.js';
import Doctor from '../models/Doctor.js';
import Appointment from '../models/Appointment.js';
import User from '../models/User.js';

const startOfDay = (value) => {
  const date = value ? new Date(`${value}T00:00:00.000Z`) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

export const getDashboardData = async (req, res, next) => {
  try {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const [totalDoctors, totalPatients, todayAppointments, pendingAppointments] = await Promise.all([
      Doctor.countDocuments(),
      Patient.countDocuments(),
      Appointment.countDocuments({ date: { $gte: today, $lt: tomorrow } }),
      Appointment.countDocuments({ status: 'pending' }),
    ]);
    res.json({
      success: true,
      data: { doctors: totalDoctors, patients: totalPatients, todayAppointments, pendingAppointments },
    });
  } catch (error) { next(error); }
};

export const getAppointmentsReport = async (req, res, next) => {
  try {
    const match = {};
    if (req.query.from || req.query.to) {
      match.date = {};
      const from = startOfDay(req.query.from);
      const to = startOfDay(req.query.to);
      if (from) match.date.$gte = from;
      if (to) { to.setUTCDate(to.getUTCDate() + 1); match.date.$lt = to; }
    }
    if (req.query.status) match.status = req.query.status;
    if (req.query.doctor) {
      if (!mongoose.isValidObjectId(req.query.doctor)) {
        return res.status(400).json({ success: false, message: 'Invalid doctor id' });
      }
      match.doctor = new mongoose.Types.ObjectId(req.query.doctor);
    }
    const report = await Appointment.aggregate([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    const appointments = await Appointment.find(match)
      .populate('patient')
      .populate({ path: 'doctor', populate: { path: 'user', select: 'name' } })
      .sort({ date: -1 });
    res.json({ success: true, data: { summary: report, appointments } });
  } catch (error) { next(error); }
};

export const getDoctorsReport = async (req, res, next) => {
  try {
    const report = await Appointment.aggregate([
      { $group: { _id: '$doctor', total: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } }, pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } } } },
      { $lookup: { from: 'doctors', localField: '_id', foreignField: '_id', as: 'doctor' } },
      { $unwind: '$doctor' },
      { $lookup: { from: 'users', localField: 'doctor.user', foreignField: '_id', as: 'user' } },
      { $project: { _id: 1, total: 1, completed: 1, pending: 1, specialization: '$doctor.specialization', doctorName: { $arrayElemAt: ['$user.name', 0] } } },
    ]);
    res.json({ success: true, data: report });
  } catch (error) { next(error); }
};

export const getPatientsReport = async (req, res, next) => {
  try {
    const match = {};
    if (req.query.from || req.query.to) {
      match.createdAt = {};
      const from = startOfDay(req.query.from);
      const to = startOfDay(req.query.to);
      if (from) match.createdAt.$gte = from;
      if (to) { to.setUTCDate(to.getUTCDate() + 1); match.createdAt.$lt = to; }
    }
    const report = await Patient.aggregate([
      { $match: match },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    res.json({ success: true, data: report });
  } catch (error) { next(error); }
};

export const exportReport = async (req, res, next) => {
  try {
    const type = req.query.type || 'csv';
    const appointments = await Appointment.find()
      .populate({ path: 'patient', populate: { path: 'user', select: 'name email' } })
      .populate({ path: 'doctor', populate: { path: 'user', select: 'name' } })
      .sort({ date: -1 });

    const rows = appointments.map((item) => ({
      id: item._id,
      patient: item.patient?.user?.name || item.patient?.patientId || '',
      doctor: item.doctor?.user?.name || '',
      date: item.date?.toISOString().slice(0, 10),
      timeSlot: item.timeSlot,
      status: item.status,
    }));

    if (type === 'pdf') {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="appointments-report.pdf"');
      const lines = ['Appointments Report', ...rows.map((row) =>
        `${row.date} | ${row.timeSlot} | ${row.patient} | ${row.doctor} | ${row.status}`)];
      const escapePdf = (value) => String(value).replace(/[\\()[\]]/g, '\\$&').replace(/[^\x20-\x7E]/g, '');
      const stream = ['BT', '/F1 12 Tf', '50 760 Td', '14 TL'];
      lines.forEach((line, index) => stream.push(index === 0 ? `(${escapePdf(line)}) Tj` : `T* (${escapePdf(line)}) Tj`));
      stream.push('ET');
      const content = stream.join('\n');
      const objects = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
        `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      ];
      let pdf = '%PDF-1.4\n';
      const offsets = [0];
      objects.forEach((object, index) => {
        offsets.push(Buffer.byteLength(pdf));
        pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
      });
      const xrefOffset = Buffer.byteLength(pdf);
      pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
      for (let index = 1; index <= objects.length; index += 1) {
        pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
      }
      pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
      res.send(Buffer.from(pdf, 'ascii'));
      return;
    }

    const columns = ['id', 'patient', 'doctor', 'date', 'timeSlot', 'status'];
    const escapeCsv = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const csv = [columns.join(','), ...rows.map((row) => columns.map((column) => escapeCsv(row[column])).join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="appointments-report.csv"');
    res.send(csv);
  } catch (error) { next(error); }
};
