const mongoose = require("mongoose");
const bcrypt=require("bcrypt")
const resetSchema=new mongoose.Schema({
    userId:{
        type:mongoose.Schema.Types.ObjectId,
        required:true,
        ref:"User",
    },
    otp:{
        type:String,
        required:true,
    },
    otpExpiryTime:{
        type:Date,
        required:true,
    },
    
});

resetSchema.methods.GenerateOtp=async function(){
    return Math.floor(100000 + Math.random() * 900000).toString();
}

resetSchema.methods.verifyOtp=async function(receievedOtp){
    const reset=this;
    const {otp}=reset;
    const isOtpValid=await bcrypt.compare(receievedOtp,otp);
    return isOtpValid;
}

const Reset=mongoose.model("Reset",resetSchema);

module.exports=Reset;