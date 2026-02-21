const nodemailer = require('nodemailer');
const dotenv = require('dotenv');

dotenv.config();

// Create a transporter using SMTP
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  tls: {
    rejectUnauthorized: false // Bypasses the certificate validation
  }
});

// Send an email using the transporter
const sendEmail = async ({ to, subject, html, text, replyTo, attachments }) => {
  if (!to) {
    console.warn("No recipient email provided");
    return;
  }

  const mailOptions = {
    from: `"Access Map" <${process.env.SMTP_USER}>`,
    to,
    subject,
    html,
    text: text || html.replace(/<[^>]*>/g, ''), // Fallback text version
  };

  if (replyTo) {
    mailOptions.replyTo = replyTo;
  }

  if (attachments && Array.isArray(attachments) && attachments.length > 0) {
    // Accepts array of attachment objects: { filename, content, contentType }
    mailOptions.attachments = attachments;
  }

  try {
    const result = await transporter.sendMail(mailOptions);
    console.log(`Email sent to ${to}: ${result.messageId}`);
    return result;
  } catch (error) {
    console.error(`Failed to send email to ${to}:`, error.message);
    throw error;
  }
};

module.exports = {
  sendEmail,
};