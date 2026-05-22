# QR EATS 🍽️

A complete Full-Stack Restaurant & Café Management System built with Node.js, Express, MongoDB, and Vanilla JavaScript.

## Prerequisites

Before running the application, make sure you have the following installed on your system:
1. **Node.js** (v14 or higher recommended)
2. **MongoDB** (Running locally on default port 27017)

## How to Run

1. **Start MongoDB Database**
   Make sure your local MongoDB instance is running. The app connects to `mongodb://localhost:27017/qreats`.

2. **Install Dependencies**
   Open your terminal, navigate to the `backend` folder, and install the required npm packages:
   ```bash
   cd backend
   npm install
   ```

3. **Start the Server**
   Still inside the `backend` folder, start the application:
   ```bash
   npm start
   ```
   *(Or use `npm run dev` if you want to run it with nodemon for development)*

4. **Access the Application**
   Open your web browser and go to:
   - **Main Website / Dashboard**: [http://localhost:5000](http://localhost:5000)
   - *Note: The frontend is served directly by the Express backend.*

## Demo Accounts

You can register a new account, or use the built-in frontend demo structure by creating an account. The application uses JWT for authentication and will keep you logged in.

## Project Structure

- `backend/` - Node.js Express server, MongoDB models, API routes, controllers, and Socket.io setup.
- `frontend/` - Pure HTML, CSS (Vanilla with custom design system), and JavaScript. Fully responsive.
  - `pages/login.html` & `pages/register.html` - Authentication
  - `pages/dashboard.html` - Restaurant Owner Dashboard
  - `index.html` - Landing Page
  - `menu.html` - Customer Mobile Menu & Ordering UI
