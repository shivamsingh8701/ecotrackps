# EcoTrack implementation plan

## Build
- Create a responsive single-page EcoTrack experience with a compact desktop navigation and mobile menu.
- Add the landing introduction, transparent methodology, calculation workflow, results dashboard, history, and project footer.
- Use a calm neutral/forest-green design system with modern typography, restrained motion, accessible contrast, subtle borders, and compact rounded surfaces.

## Calculator and results
- Build validated inputs for transport, electricity, food habits, and waste, including optional electricity guidance and waste type.
- Keep all emission factors and calculation formulas in one documented module, with explicit estimate disclaimers.
- Show daily, weekly, and monthly estimates; contributor breakdown; largest contributor; tailored suggestions; and a live “What if?” car-reduction simulation.

## Local data and behavior
- Save only completed user calculations to local storage and display them in a real history list.
- Add an accessible confirmation dialog for clearing history, with empty states instead of fabricated data.
- Support keyboard use, visible focus states, reduced motion, responsive charts, friendly validation, and smooth result transitions.

## Technical details
- Use TanStack Start’s existing React/TypeScript/Vite setup, Tailwind v4 semantic tokens, Lucide icons, shadcn controls, Zod validation, and Recharts.
- Keep calculator logic outside the page component and reuse it for the main result and simulation.
- Add route-specific metadata and verify the key flow at desktop and mobile sizes.
