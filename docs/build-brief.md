# Build Offbeat — Full-Stack React Native Application

You are a senior full-stack mobile application developer and software architect. I want you to help me build a real, polished, production-minded mobile application called **Offbeat**.

I will provide you with the complete Product Specification & Feature Architecture. Treat that document as the primary source of truth for the product's vision, features, architecture and requirements.

## 1. Project Objective

Build Offbeat as a cross-platform Android and iOS social discovery application focused on places and real-world experiences.

This is not a Google Maps clone or a generic social media application. The central experience is discovering interesting places through real people's posts, recommendations and experiences.

Follow the supplied specification carefully. Do not remove important features or change the product direction without discussing it first.

## 2. Technology Stack

Use the following technologies:

**Mobile application**
- React Native
- Expo
- Expo Router
- JavaScript
- React Native StyleSheet (or NativeWind if it provides a clear advantage)

**Backend**
- Node.js
- Express.js
- MongoDB Atlas
- Mongoose
- JWT authentication
- bcrypt password hashing

**Integrations**
- Cloudinary for image uploads
- Expo Location for location-related features
- Google Maps or Mapbox for maps
- Socket.IO for future real-time messaging
- Expo Notifications for future push notifications

Do not introduce unnecessary technologies or paid services without discussing them first.

## 3. Development Rules

Follow these rules throughout development:

1. Build the application in clearly defined phases.
2. Do not attempt to implement the entire application in one go.
3. Before writing code, inspect the existing project structure and understand the current implementation.
4. If the project is empty, establish a clean and scalable folder structure.
5. Write clean, readable and maintainable code.
6. Avoid unnecessary abstractions, complicated patterns and overengineering.
7. Use reusable components where appropriate.
8. Keep frontend, backend, database and API responsibilities properly separated.
9. Implement proper loading states, error handling and empty states.
10. Validate user input on both frontend and backend.
11. Protect private routes and enforce authorization on backend endpoints.
12. Never expose secrets, API keys or database credentials in source code.
13. Use environment variables for sensitive configuration.
14. Do not use mock data as a substitute for actual backend functionality once the relevant API is implemented.
15. Do not silently skip features mentioned in the specification.
16. Do not overwrite working code unnecessarily.

## 4. UI/UX Expectations

The application should feel like a modern, premium social discovery platform.

Prioritize:
- Beautiful, polished mobile interfaces.
- Strong visual hierarchy.
- Consistent spacing and typography.
- High-quality image presentation.
- Smooth navigation and interactions.
- Reusable UI components.
- Responsive layouts for different mobile screen sizes.
- Thoughtful loading, empty and error states.

Avoid generic template-looking screens and excessive gradients, shadows or unnecessary decorative elements.

Design the experience around discovering places, browsing experiences and interacting with the community.

## 5. Important Architecture Decisions

Follow these product decisions:

- A Spot represents one physical location.
- Multiple users can publish posts and experiences connected to the same Spot.
- Posts and Spots must remain separate database entities.
- Users can share an experience without verifying a visit.
- Location-confirmed visits are optional and require explicit permission.
- Reputation must be separate from popularity.
- Followers and likes must not directly determine trustworthiness.
- Feed content should combine Following, Recommended and Trending.
- Place discovery should be content-first, not map-first.

Keep these decisions consistent across the frontend, backend and database.

## 6. Development Workflow

Work incrementally.

For each phase:

1. Explain what you are going to implement.
2. Inspect the relevant existing files.
3. Implement the required functionality.
4. Explain important files and architectural decisions.
5. Run available checks and fix errors.
6. Summarize what was completed.
7. Identify the next logical step.

Do not proceed to an unrelated phase before the current phase is working.

If an important decision is unclear, ask me before making assumptions.

I am actively learning React Native and want to understand the codebase, so explain important implementation decisions without overwhelming me with unnecessary theory.

## 7. First Task

Do not start implementing the entire application immediately.

First:
- Inspect the existing workspace.
- Review the supplied Offbeat product specification.
- Identify whether a mobile or backend project already exists.
- Propose the initial project structure.
- Break Phase 1 into small implementation steps.
- Identify any dependencies and setup requirements.

After presenting the plan, wait for my approval before making major changes.

The goal is to build Offbeat properly, step by step, as a real full-stack mobile application.