
import { supabase } from './supabase.js';

// ===================================
// SIGNUP FUNCTIONALITY
// ===================================

const signupForm = document.getElementById('signupForm');

if (signupForm) {

    signupForm.addEventListener('submit', async function(event) {

        event.preventDefault();

        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        const { data, error } = await supabase.auth.signUp({
            email: email,
            password: password
        });

        const message = document.getElementById('message');

   
if (error) {
    message.textContent = error.message;
} else {
    message.textContent =
        'Registration submitted! Please check your email for confirmation. If you already have an account, please log in instead.';

    signupForm.reset();

    setTimeout(() => {
        window.location.href = '/login.html';
    }, 5000);
}


    });

}


// ===================================
// LOGIN FUNCTIONALITY
// ===================================

const loginForm = document.getElementById('loginForm');

if (loginForm) {

    loginForm.addEventListener('submit', async function(event) {

        event.preventDefault();

        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        const { data, error } = await supabase.auth.signInWithPassword({
            email: email,
            password: password
        });

        const message = document.getElementById('message');
console.log("Login response:", data);
console.log("Login error:", error);

if (error) {
    message.textContent = error.message;
    console.error("Login failed:", error);
} else {
    message.textContent = 'Login successful!';

    console.log("Redirecting to dashboard...");

    window.location.href = '/dashboard.html';
}

    });

}



// ===================================
// FORGOT PASSWORD FUNCTIONALITY
// ===================================

const forgotPasswordForm = document.getElementById('forgotPasswordForm');

if (forgotPasswordForm) {

    forgotPasswordForm.addEventListener('submit', async function(event) {

        console.log('Forgot Password form submitted');

        event.preventDefault();

        const email = document.getElementById('email').value;
        const message = document.getElementById('message');

        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/reset-password.html`
        });

        console.log('Password reset error:', error);

        if (error) {

            message.textContent = error.message;

        } else {

            message.textContent =
                'If an account exists for this email, a password reset link will be sent. Please check your inbox.';

            forgotPasswordForm.reset();

        }

    });

}

 
// ===================================
// RESET PASSWORD FUNCTIONALITY
// ===================================

const resetPasswordForm = document.getElementById('resetPasswordForm');

if (resetPasswordForm) {

    resetPasswordForm.addEventListener('submit', async function(event) {

        event.preventDefault();

        const newPassword = document.getElementById('newPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        const message = document.getElementById('message');

        // Check whether passwords match
        if (newPassword !== confirmPassword) {
            message.textContent = 'Passwords do not match!';
            return;
        }

        // Check whether the reset link created a valid session
        const { data: { session }, error: sessionError } =
            await supabase.auth.getSession();

        if (sessionError || !session) {
            message.textContent =
                'Your password reset link is invalid or expired. Please request a new link.';
            return;
        }

        // Update password in Supabase Auth
        const { error } = await supabase.auth.updateUser({
            password: newPassword
        });

        if (error) {
            message.textContent = error.message;
        } else {
            message.textContent = 'Password updated successfully! Redirecting to login...';

            resetPasswordForm.reset();

            await supabase.auth.signOut();

            setTimeout(() => {
                window.location.href = '/login.html';
            }, 3000);
        }

    });

}
