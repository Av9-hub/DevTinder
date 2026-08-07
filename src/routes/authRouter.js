const express=require('express')
const authRouter=express.Router()
const { validateSignUpData,validateResetPassword } = require('../utils/validation');
const validator=require("validator")
const User=require('../models/user');
const bcrypt=require("bcrypt");
const googleAuth=require("../utils/googleAuth")
const Reset=require("../models/passwordReset")
const sendEmail=require("../utils/sendEmail")
const crypto=require("crypto")

//file name not need to be same as router name

const isProduction = process.env.NODE_ENV === "production";
authRouter.post("/signUp",async (req,res)=>{
    try{
        //validate data->CreateUser
        validateSignUpData(req);
        
        //deStructuring
        const {firstName,lastName,password,gmail}=req.body;

        //BECRYPT PASSWORD
        const bcryptPassword=await bcrypt.hash(password,10);

        // CREATING AN INSTANCE OF USER MODEL   
        

        //instance of User model
        const user=new User({
            firstName,lastName,gmail,password:bcryptPassword,
        })

        const savedUser=await user.save();
        const token=await savedUser.JWTtoken();
        res.cookie("token", token, {
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? "none" : "lax",
            expires: new Date(Date.now() + 24 * 3600000),
        });
        res.json({message:"Data Saved Successfully",data:savedUser});
        
        
    }
    catch(err){
        res.status(404).send("ERROR! "+err.message);
    }
})

authRouter.post("/login",async (req,res)=>{
     const {gmail,password}=req.body;
    try{
        //VALIDATE GMAIL
        if(!validator.isEmail(gmail)){
            throw new Error("Enter a valid gmail.")
        }

        //Check Gmail in DB
        const savedUser=await User.findOne({gmail:gmail});
        if(!savedUser){
            throw new Error("Gmail not registered. ");
        }
            const isPasswordValid=await savedUser.isPassValid(password);
            if(!isPasswordValid){
                throw new Error("Invalid Password. ");
            }
                const token=await savedUser.JWTtoken();
                res.cookie("token", token, {
                    httpOnly: true,
                    secure: isProduction,
                    sameSite: isProduction ? "none" : "lax",
                    expires: new Date(Date.now() + 24 * 3600000),
                });
                res.send(savedUser);
        
        }
    catch(err){
        res.status(404).send("ERROR! "+err.message);
    }     
})

authRouter.post("/logout",(req,res)=>{
        res.cookie("token", "", {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? "none" : "lax",
        expires: new Date(0),
    });
        res.send("logout successfully..");
})

authRouter.post("/auth/google",googleAuth);

authRouter.post("/auth/forgotPassword",async(req,res)=>{
    try{
    
        const {gmail}=req.body;
        const user=await User.findOne({gmail});
        if(!user){
            return res.status(404).send("Gmail is not registered.")
        }
        let reset=await Reset.findOne({userId:user._id});
        if(!reset){
            reset= new Reset({userId:user._id});
        }
        const otp=await reset.GenerateOtp();
        console.log(otp);
        const newHashOtp=await bcrypt.hash(otp,10);
       
        reset.otp=newHashOtp;
        reset.otpExpiryTime=Date.now() + 10 * 60 * 1000;
        
        await reset.save();
        try{
        await sendEmail.run("Reset Your Password - OTP","We received a request to reset your password.<br/>Your OTP: "+otp);     
        }
        catch{
            //rollback otp save
            await Reset.deleteOne({userId:user._id});
            return res.status(400).json({
                message:" Email could not be delivered. Please check your gmail address."
            });
        }
        return res.status(202).json({msg:"Otp saved & sent successfully"})
    }
    catch(err){
        res.status(500).send("ERROR! "+err.message);
    }
})

authRouter.post("/auth/verifyOtp",async(req,res)=>{
    try{
        const {otp,gmail}=req.body;
        if(!otp||!gmail){
            return res.status(400).json({msg:"Otp and gmail required"});
        }
        const receievedOtp=otp;
        const user=await User.findOne({gmail});
        if(!user){
            return res.status(400).json({msg:"Gmail not registered"});
        }
        let reset=await Reset.findOne({userId:user._id});
        if(!reset||!reset.otp||!reset.otpExpiryTime){
            return res.status(400).json({msg:"Otp not send"});
        }
        
        if (reset.otpExpiryTime < Date.now()) {
            return res.status(400).json({ message: "Otp Expired!" });
        }
        const isOtpMatch=await reset.verifyOtp(receievedOtp);
        
        if(!isOtpMatch){
            return res.status(400).json({message:"Wrong Otp! Enter correct OTP"});
        }
        const resetToken=crypto.randomBytes(32).toString("hex");
        user.passwordResetToken=await bcrypt.hash(resetToken,10);
        user.passwordResetExpiry=Date.now()+10*60*1000;
        await user.save();
        await Reset.deleteOne({userId:reset.userId});
        res.status(200).json({message:"Otp verified",resetToken});
    }
    catch(err){
        res.status(500).send("ERROR! "+err.message);
    }
})

authRouter.post("/auth/resetPassword",async(req,res)=>{
    try{
        const {gmail,passwordResetToken,newPassword}=req.body;
        if(!gmail||!passwordResetToken||!newPassword){
            return res.status(400).json({msg:"Email & ResetToken & Pass required"});
        }

        const user=await User.findOne({
            gmail,
            passwordResetExpiry:{$gt:Date.now()}
        });
        if (!user) {
        return res.status(404).json({ message: "Reset token expired or user not found" });
        }
        const isTokenValid=await bcrypt.compare(passwordResetToken,user.passwordResetToken);
        if(!isTokenValid){ 
            return res.status(400).json({msg:"Invalid token"});
        }
        const isPasswordValid=await validateResetPassword(user,newPassword);
        if(!isPasswordValid){
            return res.status(400).json({msg:"Password must contain A-Z,a-z,0-9,@-_ & Size>7"})
        }
        const hashedPassword=await bcrypt.hash(newPassword,10);
        user.password=hashedPassword;
        user.passwordResetExpiry=undefined;
        user.passwordResetToken=undefined;

        await user.save();     
        return res.status(200).json({msg:"Password changed successfully"})
    }
    catch(err){
        return res.status(500).json({error:err.message});
    }
})



module.exports=authRouter;
