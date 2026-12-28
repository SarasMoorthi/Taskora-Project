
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
    }, 3000);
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
