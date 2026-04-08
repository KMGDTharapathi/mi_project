#  MI Project 

##  Overview
This project is a **Mini ERP (Enterprise Resource Planning) system** developed to manage organizational operations such as product rates, services, and executive-level configurations.

It is built using a **full-stack architecture** with:
-  Frontend: React.js  
-  Backend: Django / Django REST Framework  
-  Database: PostgreSQL  

The system allows administrators to manage data efficiently through a user-friendly interface.



##  Features
-  User Authentication (Admin Login)
-  Manage Product Rates
-  Service & Executive Level Handling
-  REST API Integration
-  Responsive UI (React)
-  Database Management with PostgreSQL



##  Tech Stack

### Frontend
- React.js
- HTML5, CSS3, JavaScript

### Backend
- Django
- Django REST Framework

### Database
- PostgreSQL

### Tools
- Git & GitHub
- VS Code


##  Default Login Credentials

Username: admin  
Password: Admin@1234


##  Installation & Setup

### 1️ Clone the Repository

git clone https://github.com/KMGDTharapathi/mi_project.git
cd mi_project

### 2️ Backend Setup (Django)
cd backend
python -m venv venv
venv\Scripts\activate   # Windows
pip install -r requirements.txt

python manage.py migrate
python manage.py runserver


##  Default Login Credentials
3️ Frontend Setup (React)
cd frontend
npm install
npm start

## Running the Application
Backend: http://127.0.0.1:8000
Frontend: http://localhost:3000
