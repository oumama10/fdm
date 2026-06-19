# Common Tasks

## Add a New API Endpoint
1. Identify the owning app.
2. Add or update the serializer.
3. Add the view or viewset action.
4. Wire the route in the app `urls.py`.
5. Update permissions and filters.

## Add a New Stock Rule
1. Change the model or service that owns the quantity invariant.
2. Update signals if side effects should propagate.
3. Add a reporting adjustment if the KPI must include the new state.

## Add a New Frontend Page
1. Create the page component in the relevant role folder.
2. Add the route in `frontend/src/App.jsx`.
3. Connect the API call and handle loading/error states.

## Seed Test Data
- Use the backend helper scripts for roles, users, resources, and articles.
- Rebuild the database only in local development.
