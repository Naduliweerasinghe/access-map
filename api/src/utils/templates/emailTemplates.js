const verifyEmailTemplate = (verificationURL) => {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #2c3e50; margin-bottom: 10px;">Welcome to Access Map!</h1>
        </div>
        
        <div style="background-color: #f8f9fa; padding: 20px; border-radius: 6px; margin-bottom: 24px;">
            <p style="color: #34495e; margin-bottom: 20px;">To complete your registration and start using our platform, please verify your email address by clicking the button below:</p>
            
            <div style="text-align: center;">
                <a href="${verificationURL}" style="display: inline-block; background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold; margin: 20px 0;">Verify Email Address</a>
            </div>
            
            <p style="color: #7f8c8d; font-size: 14px; margin-top: 16px;">If the button above doesn't work, you can also copy and paste the following link into your browser:</p>
            <p style="word-break: break-all; color: #3498db; font-size: 14px;">${verificationURL}</p>
        </div>
        
        <div style="text-align: center; color: #7f8c8d; font-size: 14px;">
            <p>This verification link will expire in 24 hours.</p>
            <p>If you didn't create an account with us, please ignore this email.</p>
        </div>
        
        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0; text-align: center;">
            <p style="color: #7f8c8d; font-size: 12px;">© 2026 Access Map. All rights reserved.</p>
        </div>
    </div>
    `;
};

const resetPasswordTemplate = (resetURL) => {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #2c3e50; margin-bottom: 10px;">Password Reset Request</h1>
        </div>
        
        <div style="background-color: #f8f9fa; padding: 20px; border-radius: 6px; margin-bottom: 24px;">
            <p style="color: #34495e; margin-bottom: 20px;">We received a request to reset your password. Click the button below to choose a new password:</p>
            
            <div style="text-align: center;">
                <a href="${resetURL}" style="display: inline-block; background-color: #e74c3c; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold; margin: 20px 0;">Reset Password</a>
            </div>
            
            <p style="color: #7f8c8d; font-size: 14px; margin-top: 16px;">If the button above doesn't work, you can also copy and paste the following link into your browser:</p>
            <p style="word-break: break-all; color: #3498db; font-size: 14px;">${resetURL}</p>
        </div>
        
        <div style="text-align: center; color: #7f8c8d; font-size: 14px;">
            <p>This link will expire in 1 hour.</p>
            <p>If you didn't request a password reset, you can safely ignore this email.</p>
        </div>
        
        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0; text-align: center;">
            <p style="color: #7f8c8d; font-size: 12px;">© 2026 Access Map. All rights reserved.</p>
        </div>
    </div>
    `;
};

module.exports = {
  verifyEmailTemplate,
  resetPasswordTemplate,
};