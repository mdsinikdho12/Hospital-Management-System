import User from '../models/User';
import bcrypt from 'bcryptjs';


// register

const reggister = async (req,res) {

    try {

     const {name,email,username,password,phone,}= req.body;

     const existingUser = await User.findOne({email:email.toLowerCase()})

     if(existingUser){

        res.status(409).json({

            success:false,
            message :"An account with this email already axists",

        })
     }


     const user = await User.create({name,email,username,password,phone})

    } catch (error) {

    }
}


