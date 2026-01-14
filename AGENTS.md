# AGENTS.md - AI Coding Agent Guidelines

This document provides guidelines for AI coding agents working in this Tauri + React + TypeScript codebase.

## Project Overview

This is a **Tauri 2.x desktop application** with:
- **Frontend**: React 19 + TypeScript + Vite
- **Backend**: Rust (2021 edition) + Tauri
- **Package Manager**: Bun

## Project Structure

```
tauri-app/
├── src/                    # Frontend React/TypeScript source
│   ├── assets/             # Static assets (images, etc.)
│   ├── App.tsx             # Main React component
│   ├── App.css             # Component styles
│   └── main.tsx            # React entry point
├── src-tauri/              # Rust/Tauri backend
│   ├── src/
│   │   ├── lib.rs          # Tauri commands & app setup
│   │   └── main.rs         # Application entry point
│   ├── capabilities/       # Tauri permissions config
│   ├── Cargo.toml          # Rust dependencies
│   └── tauri.conf.json     # Tauri app configuration
├── public/                 # Static public assets
├── package.json            # JS dependencies & scripts
├── tsconfig.json           # TypeScript configuration
└── vite.config.ts          # Vite build configuration
```

## Build, Lint, and Test Commands

### Frontend (Bun/Vite)

```bash
# Development server (frontend only, port 1420)
bun run dev

# Type check + production build
bun run build

# Preview production build
bun run preview
```

### Tauri (Full Application)

```bash
# Run full app in development mode (frontend + Rust backend)
bun run tauri dev

# Build production application
bun run tauri build
```

### Rust Backend (run from src-tauri/)

```bash
# Build debug
cargo build

# Build release
cargo build --release

# Type check without building
cargo check

# Run linter
cargo clippy

# Format code
cargo fmt

# Run all tests
cargo test

# Run a single test by name
cargo test test_name

# Run tests in a specific module
cargo test module_name::

# Run tests with output
cargo test -- --nocapture
```

### TypeScript Type Checking

```bash
# Check types only (no emit)
tsc --noEmit

# Check types for a specific file
tsc --noEmit src/App.tsx
```

## Code Style Guidelines

### TypeScript/React (Frontend)

#### Imports
Order imports in this sequence:
1. React and React hooks
2. Third-party libraries
3. Tauri APIs (`@tauri-apps/api/*`)
4. Local components/modules
5. Assets and CSS (side-effect imports last)

```typescript
import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { MyComponent } from "./components/MyComponent";
import "./App.css";
```

#### Components
- Use **functional components** with hooks
- Use `function` declarations for components (not arrow functions)
- Export components as `export default` for main component per file

```typescript
function MyComponent() {
  const [state, setState] = useState("");
  return <div>{state}</div>;
}

export default MyComponent;
```

#### Naming Conventions
- **Components**: PascalCase (`MyComponent.tsx`)
- **Functions/variables**: camelCase (`handleClick`, `userName`)
- **CSS classes**: kebab-case (`my-component`, `greet-input`)
- **Constants**: UPPER_SNAKE_CASE for true constants

#### Types
- TypeScript strict mode is enabled
- Avoid `any` - use proper types or `unknown`
- Use type inference where possible
- Define interfaces for complex objects

```typescript
interface User {
  id: number;
  name: string;
}
```

#### Tauri Command Invocation
```typescript
// Always use async/await with invoke
const result = await invoke<string>("command_name", { argName: value });
```

### Rust (Backend)

#### Naming Conventions
- **Functions/variables**: snake_case (`my_function`, `user_name`)
- **Types/Structs**: PascalCase (`MyStruct`)
- **Constants**: UPPER_SNAKE_CASE (`MAX_SIZE`)
- **Modules**: snake_case (`my_module`)

#### Tauri Commands
- Use `#[tauri::command]` attribute
- Use `&str` for string inputs (borrowed)
- Return `String` or Result types
- Register commands in `invoke_handler`

```rust
#[tauri::command]
fn my_command(input: &str) -> String {
    format!("Processed: {}", input)
}

// In run():
.invoke_handler(tauri::generate_handler![my_command])
```

#### Error Handling
- Use `Result<T, E>` for fallible operations
- Use `.expect("message")` only for unrecoverable errors
- Prefer `?` operator for error propagation

```rust
#[tauri::command]
fn fallible_command() -> Result<String, String> {
    let data = some_operation().map_err(|e| e.to_string())?;
    Ok(data)
}
```

#### Formatting
- Run `cargo fmt` before committing
- Use `cargo clippy` to catch common issues

## Configuration Reference

### TypeScript (tsconfig.json)
- Target: ES2020
- Strict mode: enabled
- No unused locals/parameters: enforced
- JSX: react-jsx

### Vite (vite.config.ts)
- Dev server port: 1420
- HMR port: 1421
- Excludes `src-tauri/` from watch

### Tauri (src-tauri/tauri.conf.json)
- App identifier: `com.cuevaio.tauri-app`
- Default window: 800x600

## Common Patterns

### Frontend-Backend Communication

```typescript
// Frontend: Call Rust command
const response = await invoke<string>("greet", { name: "World" });
```

```rust
// Backend: Define command
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}!", name)
}
```

### Adding a New Tauri Command

1. Define the command in `src-tauri/src/lib.rs`:
```rust
#[tauri::command]
fn new_command(param: &str) -> String {
    // Implementation
}
```

2. Register it in the handler:
```rust
.invoke_handler(tauri::generate_handler![greet, new_command])
```

3. Call from frontend:
```typescript
await invoke("new_command", { param: "value" });
```

## Important Notes

- Always run `bun run tauri dev` for full-stack development
- Frontend-only dev (`bun run dev`) won't have access to Rust commands
- Rust changes require recompilation (automatic in dev mode)
- Keep Tauri command names in sync between Rust and TypeScript
