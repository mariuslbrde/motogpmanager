# MotoGP Manager

MotoGP Manager is a web application for browsing and managing MotoGP teams,
riders, Grand Prix races and race results.

The application has an Angular frontend and a Spring Boot backend. The backend
uses PostgreSQL to store data and exposes a REST API. Race results can also be
downloaded as PDF files.

https://gitdiagram.com/mariuslbrde/motogpmanager

## Main features

- Browse teams, riders, Grand Prix races and race results.
- Sign in with a user account.
- Save a favourite rider and team.
- Download race results as a PDF.
- Let administrators manage teams, riders, races and user accounts.

## Technology

- Backend: Java, Spring Boot, Spring Data JPA, Spring Security and Flyway.
- Database: PostgreSQL.
- Frontend: Angular and TypeScript.
- API documentation: Swagger UI / OpenAPI.

## Documentation

- [Run the complete application](docs/running/README.md)
- [Project structure and local services](docs/structure/README.md)
- [Frontend features by role](docs/frontend/README.md)
- [Backend packages and responsibilities](docs/backend/README.md)
- [Tests](docs/testing/README.md)
- [Ai usage](docs/ai-usage.md)

Additionaly, I added a pdf document that retrace the steps of my project, mainly with screenchots. Near the end of my implementation,
I forgot to update it each time, so the last steps dont have screenshots. 

## Quick start

See [Run the complete application](docs/running/README.md) for prerequisites,
database setup, administrator configuration, and frontend/backend commands.

## Local addresses

When running locally:

- Frontend: <http://localhost:4200>
- Backend API: <http://localhost:8080>
- Swagger UI: <http://localhost:8080/swagger-ui.html>
- pgAdmin: <http://localhost:5050>

## Project status

The application is under development. See the documentation above for current
features, known limitations and test instructions.
