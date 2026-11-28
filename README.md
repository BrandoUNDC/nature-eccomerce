# Vereda · E-commerce Minimalista de Productos Naturales

Plataforma ligera de exhibición con stock en tiempo real, carrito con redirección estructurada a WhatsApp y panel administrativo modular.

## Estructura del Proyecto

- `backend/` — API REST en **Node.js + Express + TypeScript + MySQL (`mysql2`)**, organizada en **Monolito Modular por Dominio** (`catalog`, `orders`, `settings`, `auth`) siguiendo Clean/Hexagonal Architecture.
- `frontend/` — Aplicación en **React + Vite + TypeScript + Tailwind CSS + shadcn/ui**, organizada por **Features** (`catalog`, `cart`, `orders`, `store-settings`, `auth`) con Atomic Design en `src/shared/ui/`.

## Ejecución Rápida Local

### 1. Backend y Base de Datos MySQL
Asegúrate de tener tu servicio MySQL local activo (`root` sin clave en puerto `3306`):

```bash
cd backend
npm install
npm run db:seed
npm run dev
```
El servidor correrá en `http://localhost:4000`.

### 2. Frontend
En otra terminal:

```bash
cd frontend
npm install
npm run dev
```
Abre `http://localhost:5173`.

## Acceso Inicial al Panel Admin
- **URL:** `http://localhost:5173/admin`
- **Correo:** `admin@vereda.pe`
- **Contraseña:** `admin123`
