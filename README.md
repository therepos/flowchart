## Usage

Process flowcharts written as text; GitHub draws each one as a picture in `docs` on every change.

## Structure

```
flowchart
├── .github
│   └── workflows
│       ├── ci-puml.yml
│       └── ci-mmd.yml
├── puml
├── mmd
├── docs
├── scripts
│   └── prompt.txt
└── puppeteer-config.json
```

- **ci-puml.yml** - draws every PlantUML file again when one changes.
- **ci-mmd.yml** - draws every Mermaid file again when one changes.
- **puml** - PlantUML sources, one process per file.
- **mmd** - Mermaid sources.
- **docs** - the drawn pictures, named after their source. Never edit here: the next run overwrites them.
- **prompt.txt** - the instructions to paste into a chat so a described process comes back in the house style.

## References

- [Diagrams](docs)

## Resources

- [PlantUML](https://www.plantuml.com/plantuml/)
- [Mermaid Live Editor](https://mermaid.live/)
