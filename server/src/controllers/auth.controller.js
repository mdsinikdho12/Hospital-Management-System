import jwt from 'jsonwebtoken';
import User from '../models/User.js';

import Patient from '../models/Patient.js';

// genarate token
const sign = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

//register
export const register = async (req, res, next) => {
  try {
    const { name, email, password, username, phone } = req.body;
    if (await User.findOne({ $or: [{ email: email?.toLowerCase() }, ...(username ? [{ username }] : [])] }))
      return res
        .status(400)
        .json({ success: false, message: 'Email or username already used' });
    const user = await User.create({
      name,
      email,
      password,
      username,
      phone,
      role: 'patient',
    });

    const patient = await Patient.create({ user: user._id });

    res.status(201).json({
      success: true,
      token: sign(user._id),
      user: {
        id: user._id,
        name,
        role: user.role,
        patientId: patient.patientId,
      },
    });
  } catch (error) {
    next(error);
  }
};

// login
export const login = async (req, res, next) => {
  try {
    const { email, username, password } = req.body;
    const identifier = email || username;

    if (!identifier) {
      return res.status(400).json({ success: false, message: 'Email or username is required' });
    }

    const user = await User.findOne({
      $or: [{ email: String(identifier).toLowerCase() }, { username: identifier }],
    }).select('+password');

    if (user && !user.isActive) {
      return res.status(403).json({ success: false, message: 'Account disabled' });
    }

    if (!user || !(await user.matchPassword(password))) {
      return res
        .status(401)
        .json({ success: false, message: 'Invalid credentials' });
    }

    let patientId;
    if (user.role === 'patient') {
      const patient = await Patient.findOne({ user: user._id }).select('patientId');
      patientId = patient?.patientId;
    }

    res.status(200).json({
      success: true,
      token: sign(user._id),
      user: { id: user._id, name: user.name, role: user.role, ...(patientId ? { patientId } : {}) },
    });
  } catch (e) {
    next(e);
  }
};

// password change

export const changePassword = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+password');
    if (!user || !(await user.matchPassword(req.body.oldPassword)))
      return res
        .status(400)
        .json({ success: false, message: 'old password is wrong!' });

    user.password = req.body.newPassword;
    await user.save();
    res.json({ success: true, message: 'Password updated' });
  } catch (error) {
    next(error);
  }
};


// get profile info 

export const getProfile = async (req,res,next) =>{

  try{
    const user = await User.findById(req.user._id)
    if(!user) return res.status(404).json({success:false,message:"user not found"})
    const profile = {id:user._id,name:user.name,email:user.email,username:user.username,phone:user.phone,role:user.role};
    if (user.role === 'patient') {
      const patient = await Patient.findOne({ user: user._id });
      if (patient) profile.patientId = patient.patientId;
    }
    res.status(200).json({success:true,user:profile})
  } catch(error){
    next(error)
  }

};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase() });

    if (user) {
      const token = jwt.sign(
        { id: user._id, purpose: 'password-reset' },
        process.env.JWT_SECRET,
        { expiresIn: '15m' },
      );
      return res.status(200).json({
        success: true,
        message: 'Password reset token generated',
        resetToken: token,
      });
    }

    res.status(200).json({
      success: true,
      message: 'If the email exists, a reset link will be sent',
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const newPassword = req.body.password || req.body.newPassword;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }
    const decoded = jwt.verify(req.params.token, process.env.JWT_SECRET);
    if (decoded.purpose !== 'password-reset') {
      return res.status(400).json({ success: false, message: 'Invalid reset token' });
    }

    const user = await User.findById(decoded.id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.password = newPassword;
    await user.save();
    res.status(200).json({ success: true, message: 'Password reset successfully' });
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset token' });
    }
    next(error);
  }
};



