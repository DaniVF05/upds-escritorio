-- =========================================================
-- UPDS Académico — Esquema de base de datos para Supabase
-- Ejecutar completo en: Supabase > SQL Editor > New query > Run
-- =========================================================

-- Requiere la extensión de generación de UUID (ya viene activa en Supabase)
create extension if not exists "pgcrypto";

-- ---------- MATERIAS ----------
create table if not exists public.materias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nombre text not null,
  creditos integer not null check (creditos > 0),
  created_at timestamptz not null default now()
);

-- ---------- EVALUACIONES (notas de cada materia) ----------
create table if not exists public.evaluaciones (
  id uuid primary key default gen_random_uuid(),
  materia_id uuid not null references public.materias(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nombre text not null,
  nota numeric not null check (nota >= 0 and nota <= 100),
  ponderacion numeric not null check (ponderacion > 0 and ponderacion <= 100),
  created_at timestamptz not null default now()
);

-- ---------- HORARIO ----------
create table if not exists public.horario_bloques (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  dia text not null,
  inicio time not null,
  fin time not null,
  materia text not null,
  created_at timestamptz not null default now()
);

-- ---------- PENDIENTES ----------
create table if not exists public.pendientes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  materia_id uuid references public.materias(id) on delete set null,
  materia_nombre text,
  titulo text not null,
  fecha date not null,
  prioridad text not null default 'media' check (prioridad in ('alta','media','baja')),
  hecho boolean not null default false,
  created_at timestamptz not null default now()
);

-- =========================================================
-- ROW LEVEL SECURITY: cada usuario solo ve/edita sus propios datos
-- =========================================================
alter table public.materias enable row level security;
alter table public.evaluaciones enable row level security;
alter table public.horario_bloques enable row level security;
alter table public.pendientes enable row level security;

create policy "materias_por_usuario" on public.materias
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "evaluaciones_por_usuario" on public.evaluaciones
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "horario_por_usuario" on public.horario_bloques
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "pendientes_por_usuario" on public.pendientes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- =========================================================
-- Índices útiles
-- =========================================================
create index if not exists idx_evaluaciones_materia on public.evaluaciones(materia_id);
create index if not exists idx_pendientes_fecha on public.pendientes(fecha);
