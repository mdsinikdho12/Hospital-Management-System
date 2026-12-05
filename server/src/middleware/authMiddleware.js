import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const genarateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

export const protect = async (req, res, next) => {
  const header = req.headers.authorization;

  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized!',
    });
  }

  let decoded;
  try {
    decoded = jwt.verify(header.slice(7), process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }

  req.user = await User.findById(decoded.id);

  if (!req.user || !req.user.isActive)
    return res.status(401).json({
      success: false,
      message: 'Account Disabled!',
    });

  next();
};

// authorizetion middleware
export const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access Denied',
      });
    }

    next();
  };
