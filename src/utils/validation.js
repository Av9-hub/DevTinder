const validator=require("validator");
const bcrypt=require("bcrypt")
const validateSignUpData=(req)=>{
    const {firstName,lastName,gmail,password,skills}=req.body;
    if(!firstName||!lastName){
        throw new Error("Name can't be empty.");
    }
    else if(!validator.isEmail(gmail)){
        throw new Error("ERROR! Enter a valid gmail");
    }
    else if(!validator.isStrongPassword(password)){
        throw new Error("Password must contain A-Z,a-z,0-9,@-_ & Size>7");
    }
    else if(skills?.length>=10){
        throw new Error("Skill size must less then 10 allowed");
        }
}

const validateEditProfileData=(req)=>{

    const allowedUpdate=["firstName","lastName","gmail","gender","age","image","skills","about","degree"];
    const isAllowedField=Object.keys(req.body).every(field=>allowedUpdate.includes(field));
    return isAllowedField;
}

const validateResetPassword=async(user,newPassword)=>{
    const isSamePassword=await bcrypt.compare(newPassword,user.password);
    if(isSamePassword){
        throw new Error("Enter unique password! Not matches previous.");
    }
    const isStrongPassword=validator.isStrongPassword(newPassword);
    
    return isStrongPassword;
}

module.exports={
    validateSignUpData,
    validateEditProfileData,
    validateResetPassword
}