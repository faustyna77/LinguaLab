from pathlib import Path

root = Path(__file__).resolve().parents[1] / "context/projects/lingualab-ai"
required = {
    "intake.md": ["source_mode:", "## Initial intent"],
    "research.md": ["## Confirmed inputs", "## Evidence or interview notes"],
    "product-brief.md": ["## Domain rule", "## Non-goals", "## MVP user flow"],
    "design-brief.md": ["## Ekrany i komponenty", "## Stany i błędy"],
    "technical-foundation.md": ["## Data, auth, and integrations", "## Deployment target"],
    "implementation-plan.md": ["## Implementation phases", "## Acceptance checks"],
    "workflow-input.md": ["## Execution authorization", "bootstrap: yes", "implementation: yes"],
}
for name, headings in required.items():
    text = (root / name).read_text()
    for value in ["project_id: lingualab-ai", "status:", *headings]:
        assert value in text, f"{name}: missing {value}"
print(f"Workflow artifacts: {len(required)} passed")
