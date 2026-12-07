export const Contact = {
    header: 'Contact',
    body: `
        <h2 class="section-title">Contact</h2>
        <p class="lede">Have a project or a role in mind? Email is the fastest way to reach me.</p>

        <a class="email-link" href="mailto:seyidzade62@gmail.com">seyidzade62@gmail.com</a>

        <ul class="channel-list">
            <li><a href="https://linkedin.com/in/ali-seyidzade-03020b223" target="_blank" rel="noopener">LinkedIn</a><span>Work history and background</span></li>
            <li><a href="https://github.com/Khutga" target="_blank" rel="noopener">GitHub</a><span>@Khutga, code and repositories</span></li>
            <li><a href="https://www.instagram.com/sdz.ali/" target="_blank" rel="noopener">Instagram</a><span>@sdz.ali</span></li>
        </ul>
        <p class="location">Based in Nilüfer, Bursa, Türkiye.</p>

        <h3 class="sub-title">Or send a message here</h3>
        <form id="contactForm" class="contact-form" novalidate>
            <input type="text" name="_gotcha" class="honeypot" tabindex="-1" autocomplete="off" aria-hidden="true">

            <div class="field-row">
                <div class="field">
                    <label for="formName">Name</label>
                    <input type="text" id="formName" name="name" autocomplete="name" maxlength="100" required>
                </div>
                <div class="field">
                    <label for="formEmail">Email</label>
                    <input type="email" id="formEmail" name="email" autocomplete="email" maxlength="254" required>
                </div>
            </div>
            <div class="field">
                <label for="formMessage">Message</label>
                <textarea id="formMessage" name="message" rows="5" maxlength="5000" required></textarea>
            </div>

            <div class="form-actions">
                <button type="submit" id="sendBtn" class="send-btn">Send message</button>
                <p id="formStatus" class="form-status" role="status" aria-live="polite"></p>
            </div>
            <p class="recaptcha-note">This form is protected by reCAPTCHA. Google's
                <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Privacy Policy</a> and
                <a href="https://policies.google.com/terms" target="_blank" rel="noopener">Terms of Service</a> apply.</p>
        </form>
    `
};
