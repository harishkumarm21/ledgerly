- shadcn = copy-paste components (owned code), not an npm dependency
- variants via cva() → <Button variant="outline">
- Radix UI underneath → accessibility built in


- Field errors → hidden by FormField on change
- General error → form-level onChange (events bubble from inputs to <form>)
- "Dismiss until next result": store the result object, compare with !==