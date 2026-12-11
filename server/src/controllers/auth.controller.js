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
    if (await User.findOne({ email }))
      return res
        .status(400)
        .json({ success: false, message: 'Email already used' });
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
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');

    if (!user || !(await user.matchPassword(password))) {
      return res
        .status(401)
        .json({ success: false, message: 'Invalid credentials' });
    }

    res.status(200).json({
      success: true,
      token: sign(user._id),
      user: { id: user._id, name: user.name, role: user.role },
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
      res.status(200).json({success:true,user:{id:user._id,name:user.name,email:user.email,username:user.username,phone:user.phone,role:user.role}}
    )
  } catch(error){
    next(error)
  }

};



