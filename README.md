# EcoTrack Carbon

Build a modern, minimal, responsive web application called EcoTrack — Digital Carbon Footprint Calculator.

PROJECT CONTEXT

This is a B.Tech 1st-year student project for the Digital Green Challenge.

Theme:
“My Lifestyle, My Carbon Footprint, My Responsibility”

Tagline:
“Track. Reflect. Reduce.”

The purpose of the application is to help students enter their daily lifestyle data, calculate an approximate personal carbon footprint, understand which activities contribute the most emissions, and receive practical suggestions to reduce their footprint.

The application should feel like a polished real-world product, not a typical college project.

1. DESIGN DIRECTION

Create a minimal, modern, premium and clean environmental-tech interface.

Design principles:

Minimal UI

Lots of whitespace

Clean typography

Smooth animations

Clear hierarchy

Simple navigation

Rounded cards

Subtle shadows

Soft borders

Modern dashboard design

Fully responsive

Mobile-first

No unnecessary decorations

No clutter

No excessive gradients

No cartoonish environmental graphics

Use a calm nature-inspired visual identity.

Suggested visual style

Background: very light neutral/green-tinted background

Primary: deep forest green

Secondary: muted green

Accent: soft lime/green

Text: dark charcoal

Cards: white

Borders: very subtle

Charts: clean and readable

Use a professional font such as Inter, Geist, or similar modern sans-serif.

The overall feeling should be:

Apple-like simplicity + modern SaaS dashboard + sustainability theme.

2. TECH STACK

Use:

React

TypeScript

Vite

Tailwind CSS

shadcn/ui where appropriate

Lucide icons

Recharts for charts

Do NOT add unnecessary dependencies.

The application should work completely on the frontend for the initial version.

No authentication is required.

No backend is required for the MVP.

Store the latest calculation locally using localStorage if useful.

3. APPLICATION STRUCTURE

Create the following sections:

Main navigation

Logo:

EcoTrack

Small leaf icon beside the logo.

Navigation:

Calculator

Dashboard

How It Works

Right side:

Start Calculation button.

On mobile, use a clean hamburger menu.

4. HERO / LANDING SECTION

Create a clean landing section.

Main heading:

Understand your carbon footprint.

Subheading:

Track your daily habits, discover where your emissions come from, and find simple ways to reduce your impact.

Primary button:

Calculate My Footprint

Secondary text/link:

How it works →

Add a subtle visual showing:

Lifestyle Data → CO₂e → Insights → Action

Keep this section very clean.

Do not use a huge hero image.

Instead, use a minimal abstract sustainability visualization or a clean dashboard preview.

5. CALCULATOR

Create the main calculator as a multi-section form.

Heading:

Your Daily Lifestyle

Subtitle:

Tell us about a typical day. We’ll estimate your approximate carbon footprint.

Organize inputs into clear cards.

TRANSPORT

Card title:

Transportation

Icon: car / bus

Fields:

Car

Label:
Car distance

Unit:
km/day

Two-wheeler

Label:
Bike / scooter distance

Unit:
km/day

Public transport

Label:
Bus / public transport

Unit:
km/day

Allow users to enter decimal values.

Use clean number inputs with +/− controls if appropriate.

6. ELECTRICITY

Card title:

Electricity

Icon: zap/lightning.

Input:

Daily electricity consumption

Unit:

kWh/day

Add a small helper text:

Use your approximate daily household electricity consumption.

If the user does not know the value, provide a simple optional estimate/help interaction.

7. FOOD

Card title:

Food habits

Input:

Select one:

Mostly plant-based

Vegetarian

Mixed diet

Meat-heavy diet

Do not pretend these categories produce exact emissions.

Clearly label the result as an estimate.

Add a small info icon explaining:

Food emissions depend on food type, quantity, production method and location.

8. WASTE

Card title:

Daily waste

Input:

Waste generated

Unit:

kg/day

Optional waste type selection:

Mostly recyclable

Mixed waste

Mostly organic

Keep this optional so the main calculator remains simple.

9. CALCULATION ENGINE

Create a centralized calculation system.

IMPORTANT:

Do NOT hard-code calculation logic directly into UI components.

Create a dedicated calculation utility/module.

Use a clearly documented emission-factor configuration.

For example:

transport emissions:

activity × emission factor

electricity:

kWh × electricity emission factor

food:

food category × estimated daily factor

waste:

kg waste × waste factor

Then:

Total CO₂e = Transport + Electricity + Food + Waste

All emission factors must be stored in one clearly named configuration object/file so they can easily be reviewed and replaced.

Example structure:

const EMISSION_FACTORS = {
  transport: {
    car: ...,
    twoWheeler: ...,
    bus: ...
  },
  electricity: ...,
  food: {
    plantBased: ...,
    vegetarian: ...,
    mixed: ...,
    meatHeavy: ...
  },
  waste: ...
}


IMPORTANT ACCURACY REQUIREMENT:

Do not claim that these values are universally accurate.

Show:

“Estimated using selected emission factors. Actual emissions vary by location, vehicle, electricity source, food choices and methodology.”

Create a dedicated Methodology / Sources section where emission factors can later be replaced with verified sources.

Do not fabricate citations or sources.

10. RESULTS PAGE

After clicking:

Calculate My Footprint

show a smooth transition to the results dashboard.

Main result:

Your estimated daily footprint

4.52 kg CO₂e

Below it:

≈ 31.64 kg CO₂e/week

≈ 135.60 kg CO₂e/month

Use a clean large number.

Do not use excessive animation.

11. CARBON BREAKDOWN

Create a clean interactive chart.

Use Recharts.

Show:

Transportation

Electricity

Food

Waste

Use either:

Donut chart
OR

Horizontal bar chart

Prefer a horizontal bar chart because it is easier to compare categories.

Example:

Transportation ███████████ 2.30 kg
Electricity ██████ 1.20 kg
Food ████ 0.80 kg
Waste █ 0.22 kg

Allow hover interaction to show exact values.

12. BIGGEST CONTRIBUTOR

Automatically identify the largest emission category.

Example:

Your biggest contributor

Transportation

Small explanation:

Transportation currently contributes the largest share of your estimated footprint.

Do not shame the user.

Do not use language such as:

“Bad”

“Terrible”

“You are harming the planet”

Keep the tone supportive and educational.

13. PERSONALIZED REDUCTION SUGGESTIONS

Create a section:

Small changes. Real impact.

Generate recommendations based on the user's largest contributors.

Examples:

If transportation is highest:

Walk or cycle for short trips where practical.

Consider public transport.

Consider carpooling.

Combine multiple short trips when possible.

If electricity is highest:

Switch off unused appliances.

Reduce unnecessary lighting.

Use energy-efficient appliances.

If food is highest:

Reduce avoidable food waste.

Consider more plant-based meals if suitable for the user.

If waste is highest:

Reduce single-use products.

Separate recyclable materials.

Compost suitable organic waste where possible.

Keep recommendations concise.

14. “WHAT IF I CHANGE?” FEATURE

Add an interactive section:

What if you changed one habit?

Allow the user to simulate changes.

Examples:

Reduce car travel by 20%

Show:

Current:
4.52 kg CO₂e/day

After change:
4.18 kg CO₂e/day

Potential reduction:
0.34 kg CO₂e/day

This should be calculated dynamically using the same calculation engine.

Add sliders where appropriate.

This feature is important because the competition asks participants to not only calculate but also suggest ways to reduce their footprint.

15. FOOTPRINT SCORE

Optionally create a simple score based on the user's footprint.

Example:

Carbon Profile

Low / Moderate / High

IMPORTANT:

Do not present arbitrary categories as scientific facts.

If a score is used, clearly label it:

“EcoTrack's illustrative profile based on the selected inputs — not a scientific benchmark.”

Alternatively, avoid a score entirely and focus on the actual kg CO₂e value.

Prefer accuracy over gamification.

16. DASHBOARD

Create a dashboard section showing:

Today's footprint

4.52 kg CO₂e

Weekly projection

31.64 kg CO₂e

Monthly projection

135.60 kg CO₂e

Largest contributor

Transportation

Potential reduction

0.34 kg CO₂e/day

If there is no historical data, do not create fake historical charts.

Instead show:

“Start tracking your footprint to build your history.”

17. CALCULATION HISTORY

Use localStorage.

After each calculation, save:

Date

Total footprint

Transport

Electricity

Food

Waste

Show a simple history list.

Example:

Today
4.52 kg CO₂e

Yesterday
4.81 kg CO₂e

Do not generate fake data.

Only display actual user calculations.

Allow:

Clear History

with a confirmation dialog.

18. HOW IT WORKS SECTION

Create a simple three/four-step explanation.

01 — Enter

Tell EcoTrack about your daily habits.

02 — Calculate

Your activity data is multiplied by selected emission factors.

03 — Understand

See which activities contribute most to your estimated footprint.

04 — Reduce

Get practical suggestions and simulate potential reductions.

19. METHODOLOGY SECTION

Create a dedicated section:

How we calculate

Explain:

Carbon emissions are estimated by multiplying activity data by an emission factor.

Formula:

Estimated CO₂e = Activity × Emission Factor

For example:

Distance travelled × transport emission factor

Clearly state:

Results are estimates and should not be interpreted as precise measurements. Emission factors vary by methodology, location, vehicle type, electricity source and other conditions.

Add:

Sources / References

but DO NOT invent references.

Create a structure where verified sources can be added later.

20. RESPONSIVE DESIGN

The website must work perfectly on:

Desktop

Laptop

Tablet

Mobile

On mobile:

Stack cards vertically.

Make charts responsive.

Keep buttons full width.

Keep typography readable.

Use compact navigation.

21. MICRO-INTERACTIONS

Use subtle animations:

Card fade-in

Button hover

Number count-up when results appear

Smooth page transitions

Chart animation

Progress animation

Keep animations fast and subtle.

Avoid excessive motion.

Respect:

prefers-reduced-motion

22. ACCESSIBILITY

Use:

Proper labels

Keyboard navigation

Visible focus states

Good contrast

Semantic HTML

Accessible buttons

Accessible chart descriptions where possible

Do not rely only on color to communicate information.

23. ERROR HANDLING

Validate all inputs.

Do not allow:

Negative distance

Negative electricity

Negative waste

Invalid numbers

Show friendly validation messages.

Example:

Please enter a value of 0 or more.

If all values are zero, show:

Add at least one lifestyle activity to calculate your footprint.

24. IMPORTANT PRODUCT RULES

The application must:

Never fabricate user data.

Never fabricate historical data.

Never claim exact carbon measurements.

Clearly distinguish estimates from measurements.

Keep emission factors centralized and editable.

Keep calculations transparent.

Make the methodology visible.

Avoid guilt-based environmental messaging.

Prioritize clarity and accuracy.

25. FOOTER

Footer:

EcoTrack

Track. Reflect. Reduce.

Small text:

A student-led sustainability project for the Digital Green Challenge 2026.

Links:

Calculator

How It Works

Methodology

26. FINAL UI QUALITY

The finished application should feel like a polished modern startup product.

Avoid:

❌ Cluttered UI
❌ Huge amounts of text
❌ Excessive green
❌ Cartoon illustrations
❌ Random gradients
❌ Fake statistics
❌ Fake charts
❌ Fake user history
❌ Complicated navigation
❌ Unnecessary login/signup
❌ Unnecessary backend

Prefer:

✅ Minimal
✅ Clean
✅ Modern
✅ Fast
✅ Responsive
✅ Smooth
✅ Accurate methodology
✅ Clear calculations
✅ Strong visual hierarchy
✅ Professional presentation

The final experience should communicate:

“This is a simple but thoughtfully engineered digital sustainability tool.”

Build the complete working application, not just a static mockup.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://ecotrackps.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/75db272f-59a3-4068-8a87-3c4fba937748).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
