# Dialogue authoring (private case only)
Existing case data remains private. Each NPC keeps its authored facts, replies and evidence gates. For an explicit conversation graph, each reply may add:
- entry: intro, context or observe (at most one each per NPC). Use a fact that actually answers the opening question.
- after: array of exact topic labels from this NPC. A prior matched conversation unlocks the next topic.
- aliases: explicit equivalent wording (not unrelated keywords).
- requires: existing evidence gate.
The graph is validated for cycles and references. The engine does not classify guilt or automatically write evidence. Existing exact authored topics and literal legacy match strings remain usable; arbitrary one-word substring matching in city mode is disabled. Start with two opening questions, then choose available topics. User-entered exact topics may still work without the introductory questions to preserve existing deduction routes.
For correct location-specific photos put ID-outside.jpg and ID-inside.jpg into the private media/locations directory. Both are required for replacement; IDs must match the private location record. Only revealed locations are served; interiors require presence at the location. No photos or case data are committed.
