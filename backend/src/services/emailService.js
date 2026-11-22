const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass) {
    try {
      transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
      });
      console.log(`[EmailService] Configured live SMTP transporter (${host}:${port})`);
      return transporter;
    } catch (err) {
      console.error('[EmailService] Failed initializing SMTP transporter:', err);
    }
  }
  return null;
}

/**
 * Sends a transactional password reset OTP email
 * @param {string} toEmail
 * @param {string} otpCode
 * @param {string} recipientName
 */
async function sendPasswordResetOtpEmail(toEmail, otpCode, recipientName = 'Student') {
  const mailTransporter = getTransporter();
  const fromAddress = process.env.EMAIL_FROM || '"CetBuddy Support" <noreply@cetbuddy.com>';

  const subject = 'CetBuddy - Your Password Reset Verification Code';
  const textContent = `Hello ${recipientName},\n\nYour 6-digit password reset verification code is: ${otpCode}\n\nThis code will expire in 15 minutes. If you did not request a password reset, please ignore this email.\n\nBest regards,\nCetBuddy Team`;
  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; rounded: 12px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h2 style="color: #0284c7; margin: 0;">CetBuddy Learning Platform</h2>
        <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Password Reset Request</p>
      </div>
      <p style="color: #1e293b; font-size: 15px;">Hello <strong>${recipientName}</strong>,</p>
      <p style="color: #334155; font-size: 14px; line-height: 1.6;">
        We received a request to reset your CetBuddy account password. Use the following 6-digit verification code to complete the reset:
      </p>
      <div style="background-color: #f0f9ff; border: 1px dashed #0284c7; border-radius: 8px; text-align: center; padding: 18px; margin: 24px 0;">
        <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #0284c7;">${otpCode}</span>
      </div>
      <p style="color: #64748b; font-size: 13px;">
        ⏱️ This verification code is valid for <strong>15 minutes</strong> and can only be used once.
      </p>
      <p style="color: #64748b; font-size: 13px;">
        If you did not request this password reset, please ignore this message. Your password will remain unchanged.
      </p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
      <p style="color: #94a3b8; font-size: 12px; text-align: center;">
        © 2026 CetBuddy. All rights reserved.
      </p>
    </div>
  `;

  if (mailTransporter) {
    try {
      const info = await mailTransporter.sendMail({
        from: fromAddress,
        to: toEmail,
        subject,
        text: textContent,
        html: htmlContent
      });
      console.log(`[EmailService] OTP email sent successfully to ${toEmail} (MessageId: ${info.messageId})`);
      return { success: true, delivered: true, messageId: info.messageId };
    } catch (err) {
      console.error(`[EmailService] Error sending email via SMTP to ${toEmail}:`, err.message);
      // Fallback logging for audit
      console.log(`[EmailService - Fallback Log] OTP for ${toEmail}: ${otpCode}`);
      return { success: true, delivered: false, error: err.message, fallback_logged: true };
    }
  } else {
    console.log(`[EmailService - Development/Simulated] No SMTP host configured. Generated OTP for ${toEmail}: ${otpCode}`);
    return { success: true, delivered: false, simulated: true };
  }
}

/**
 * Sends an email notification to a teacher when their account is approved by admin.
 * NOTE: Never sends passwords by email.
 * @param {string} toEmail
 * @param {string} teacherName
 * @param {string} instituteName
 */
async function sendTeacherApprovalEmail(toEmail, teacherName = 'Teacher', instituteName = 'Your Institute') {
  const mailTransporter = getTransporter();
  const fromAddress = process.env.EMAIL_FROM || '"CetBuddy Admin" <noreply@cetbuddy.com>';
  const subject = 'CetBuddy - Teacher Account Approved! 🎉';
  const textContent = `Hello ${teacherName},\n\nCongratulations! Your teacher account for ${instituteName} has been approved by the Administrator.\n\nYou can now log in to the CetBuddy mobile application using your registered email and password to create institute exams, generate join codes, and monitor proctored submissions.\n\nBest regards,\nCetBuddy Administration`;
  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h2 style="color: #059669; margin: 0;">CetBuddy Learning Platform</h2>
        <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Teacher Account Approval</p>
      </div>
      <p style="color: #1e293b; font-size: 15px;">Hello <strong>${teacherName}</strong>,</p>
      <p style="color: #334155; font-size: 14px; line-height: 1.6;">
        Great news! Your teacher registration for <strong>${instituteName}</strong> has been reviewed and <strong style="color: #059669;">APPROVED</strong> by the Administrator.
      </p>
      <div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 16px; margin: 20px 0;">
        <h4 style="margin: 0 0 8px 0; color: #065f46;">What you can do now:</h4>
        <ul style="margin: 0; padding-left: 20px; color: #047857; font-size: 13px; line-height: 1.6;">
          <li>Log in directly inside the <strong>CetBuddy Mobile App</strong> under Teacher Login.</li>
          <li>Use your own registered email (<strong>${toEmail}</strong>) and password.</li>
          <li>Create proctored institute exams with auto-generated Join Codes.</li>
          <li>Import questions via bulk JSON template or manual MPC question entry.</li>
          <li>Review real-time student submissions, accuracy, and proctoring violation logs.</li>
        </ul>
      </div>
      <p style="color: #64748b; font-size: 13px;">
        🔒 <em>Security reminder: For your account safety, passwords are never sent via email. Use the password you set during registration.</em>
      </p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
      <p style="color: #94a3b8; font-size: 12px; text-align: center;">
        © 2026 CetBuddy. All rights reserved.
      </p>
    </div>
  `;

  if (mailTransporter) {
    try {
      const info = await mailTransporter.sendMail({
        from: fromAddress,
        to: toEmail,
        subject,
        text: textContent,
        html: htmlContent
      });
      console.log(`[EmailService] Teacher approval email sent to ${toEmail} (MessageId: ${info.messageId})`);
      return { success: true, delivered: true, messageId: info.messageId };
    } catch (err) {
      console.error(`[EmailService] Error sending approval email to ${toEmail}:`, err.message);
      return { success: true, delivered: false, error: err.message, fallback_logged: true };
    }
  } else {
    console.log(`[EmailService - Simulated] Teacher approval email for ${toEmail} (${teacherName} - ${instituteName})`);
    return { success: true, delivered: false, simulated: true };
  }
}

/**
 * Sends an email notification to a teacher when their account is rejected by admin.
 * @param {string} toEmail
 * @param {string} teacherName
 * @param {string} reason
 */
async function sendTeacherRejectionEmail(toEmail, teacherName = 'Teacher', reason = 'Application details could not be verified.') {
  const mailTransporter = getTransporter();
  const fromAddress = process.env.EMAIL_FROM || '"CetBuddy Admin" <noreply@cetbuddy.com>';
  const subject = 'CetBuddy - Teacher Application Update';
  const textContent = `Hello ${teacherName},\n\nYour application for a CetBuddy Teacher account was reviewed and could not be approved at this time.\n\nReason: ${reason}\n\nIf you believe this is in error, please contact administration.\n\nBest regards,\nCetBuddy Administration`;

  if (mailTransporter) {
    try {
      await mailTransporter.sendMail({
        from: fromAddress,
        to: toEmail,
        subject,
        text: textContent
      });
      return { success: true, delivered: true };
    } catch (err) {
      console.error(`[EmailService] Error sending rejection email to ${toEmail}:`, err.message);
      return { success: true, delivered: false };
    }
  } else {
    console.log(`[EmailService - Simulated] Teacher rejection email for ${toEmail}: ${reason}`);
    return { success: true, delivered: false, simulated: true };
  }
}

module.exports = {
  sendPasswordResetOtpEmail,
  sendTeacherApprovalEmail,
  sendTeacherRejectionEmail
};
