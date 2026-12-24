# CORE Native Web Platform

CORE's native web platform is a CORE-owned application platform, not a renamed HTML/CSS/JavaScript wrapper. HTML and CSS authoring are deliberately later phases.

The long-term target is **500 implemented and tested capabilities**. A capability counts only after documented semantics, implementation, and automated tests. Roadmap names do not count as completed, and we do not claim every idea is exclusive to CORE.

## 25 capability domains (20 target capabilities each)

1. URL and navigation
2. Routing and route composition
3. HTTP requests
4. HTTP responses
5. Headers and metadata
6. Cookies and sessions
7. Forms and validation
8. Data loading and mutations
9. State and reactivity
10. Signals and subscriptions
11. Tasks and concurrency
12. Caching and invalidation
13. Offline and synchronization
14. Storage abstractions
15. Authentication primitives
16. Authorization and policy
17. Security and trust boundaries
18. Accessibility semantics
19. Internationalization and locale
20. Time, dates, and scheduling
21. Resource loading and prioritization
22. Error boundaries and recovery
23. Observability and diagnostics
24. Testing and simulation
25. Deployment and runtime configuration

## Version 0.40.0: web platform kernel

Implemented: immutable URL parsing, query lookup and construction, named and wildcard route matching, request normalization, case-insensitive validated headers, safe cookie parsing, validated response records, and a stable CORE web function registry.

These are host-facing platform primitives, not HTML or CSS. Later work will expose selected APIs through CORE-native declarations and explicit host capability grants.

## Safety model

URL parsing returns data, not code. Route parameters reject unsafe names. Header values reject CR/LF. No ambient network, cookie jar, browser DOM, or server socket access is granted. Network and browser operations require explicit host capabilities.
