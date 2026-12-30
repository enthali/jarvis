# Jarvis Ontology

This ontology defines what the Jarvis specification can trace: which kinds of
artifacts exist, which statuses they hold, and which named links connect them.
The strict documentation build enforces it, and the Impact, MECE and Trace
skills read the same file (`docs/Jarvis Ontology/ontology.toml`). The project
owns it and changes it through a normal Change, because a change to the
ontology reaches back through everything recorded so far.

The ontology describes the shape of the graph. It does not assign work to
actors: the applicable Contract declares ownership, current responsibility,
decisions and evidence for each change.

## The Structure

The graph is a tree of membership with a chain of specification below it:

```text
root  ROOT_JARVIS
 └─ area   (eleven product areas, each tracked_by the root)
     └─ story   (each tracked_by exactly one area)
         ├─ req   implements story     ──  req    (specializes req)
         │                             ──  design (details req; optional/sparse)
         │                             ──  vc     (verifies req or design)
         │                             ──  doc    (includes req)
         ├─ ac    validates story
         └─ story relates_to story      (dependency across areas)
```

The Root and the product areas exist to find the impact of a change quickly. Read
the Root, see the areas, pick the area the change belongs to, and start the
impact analysis from that area's stories. Membership is a tree: a story is
never in two areas. A dependency on another area's story is written on the
dependent story with `relates_to`; the other story does not link back. Use
`relates_to` only for a functional dependency that a change in either story can
break. If most stories relate to most others, the tree no longer locates
anything.

The area tree only chooses where an analysis starts. The links from story to
requirement to detailed design and to user documentation cross area boundaries and
stay authoritative for the actual impact.

## Need Types

| Type | Prefix | Question it answers | Meaning |
|---|---|---|---|
| `root` | `ROOT_` | Where does the graph start? | The single anchor, the Jarvis VS Code extension as a product. Exactly one exists. |
| `area` | `AREA_` | Which capability? | One product area: a capability of the product. Each is tracked by the Root. Its text states what belongs inside it. |
| `story` | `US_` | Why? | The user need a requirement serves. |
| `req` | `REQ_` | What? | An observable obligation of the product. |
| `design` | `DES_` | How? | The detailed design that realizes one or more requirements. Optional and sparse; also covers architectural decisions when needed (there is no separate `adr` Need type). |
| `ac` | `AC_` | Did we build the right thing? | One acceptance criterion: something a user can observe and judge by hand, in Given/When/Then form, linked to the story it validates. |
| `vc` | `VC_` | Did we build the thing right? | One verification criterion: a checkable expectation verified against a requirement or detailed design. |
| `doc` | `DOC_` | Where is it explained? | One user-facing documentation surface, such as a user guide. The Need stays in the graph while `realized_by` names the document, which carries no Needs markup. |

An `ac` holds only what a person must judge: the observable outcome of a user
journey. Corner cases, boundary values, error paths and anything a program can
decide belong to verification criteria (`vc`) and automated tests, which trace
to a requirement or design, not to an `ac`. A feature story usually needs a few
criteria, not one per behaviour.

Every Need carries an explicit ID, and IDs are unique across the project.

## Links

A link is stored on the Need it starts from and points outward. Sphinx-Needs
also exports the incoming side, so every link can be followed in both
directions.

| Link | From | To | Incoming name | Meaning |
|---|---|---|---|---|
| `tracked_by` | `area` | `root` | `tracks` | The area declares its membership in the product. |
| `tracked_by` | `story` | `area` | `tracks` | The story declares its area. Exactly one. |
| `relates_to` | `story` | `story` | `is related from` | The dependent story names a story it functionally depends on. |
| `validates` | `ac` | `story` | `is validated by` | The criterion shows that the story's intent is satisfied. |
| `implements` | `req` | `story` | `is implemented by` | The requirement realizes the story's reason. |
| `specializes` | `req` | `req` | `is specialized by` | The specializing requirement narrows or refines a broader requirement. |
| `details` | `design` | `req` | `is detailed by` | The detailed design elaborates how the requirement is realized. |
| `verifies` | `vc` | `req`, `design` | `is verified by` | The verification criterion checks that the requirement or design holds. |
| `includes` | `doc` | `req` | `included_in` | The surface explains the requirement in user-oriented form. The incoming side shows which documents to review when the requirement changes. |
| `links` | `story`, `req`, `design` | any Need | `links_back` | An untyped cross-reference. It carries no obligation and no endpoint rule. |

`implements`, `details`, and `verifies` hold every story, requirement, or
design a Need realizes, elaborates, or verifies; a requirement, design, or
verification criterion may name several. A refinement between requirements uses
`specializes`. A reference between two designs or from a design to a story stays
in `links`.
## Required Links

The strict documentation build fails when any of these is violated:

| Need | Rule |
|---|---|
| `area` | One `tracked_by` to a `root`. |
| `story` | One `tracked_by` to an `area`. |
| `ac` | At least one `validates`, and every target is a `story`. |
| `vc` | At least one `verifies`, and every target is a `req` or `design`. |
| `story` | At least one incoming `implements` from a `req`. |
| `req` | At least one `implements`, and every target is a `story`. |
| `design` | At least one `details`, and every target is a `req`. |
| `doc` | At least one `includes`, and every target is a `req`. |
| `relates_to` | Leaves a `story` and reaches a `story`. |
| `specializes` | Leaves a `req` and reaches a `req`. |

The ontology file combines two mechanisms: `[needs.warnings]` filters detect a
missing link, and `[[needs.schema_definitions.schemas]]` rules check the type at
each end of a link and the one-parent limit. The non-quiet build output names the
offending Need and the rule key or schema ID. The checks establish minimum link
presence and permitted endpoint types, not whether the relationship is
semantically right; review still checks that.

In Step 1 (ahead of the area-by-area spec rewrite), a `story` is not yet
required to have an incoming `validates` from an `ac`, and a `req` or `design`
is not yet required to have an incoming `verifies` from a `vc`. The strict
warnings `req_lacks_incoming_verifies` and `story_lacks_incoming_validates` are
deferred to Step 2 so existing legacy Needs remain green.

## Options

| Option | Use |
|---|---|
| `priority` | The relative importance of the Need. |
| `rationale` | The reason behind the Need. |
| `realized_by` | A plain path to the file that is the realization, such as the user guide a `doc` Need stands for. It is a path, not a link to another Need. |

## Statuses

The Architect, as owner of the specification, sets a Need's status, on the
evidence named below. Statuses never record the User's decision; see
Validation.

| Status | Meaning | Evidence required to enter it |
|---|---|---|
| `draft` | Being written. | None. |
| `open` | Identified, not started. | None. |
| `approved` | `story`, `req`, `design`: ready for implementation. `ac`, `vc`: ready to be executed. | The decision of the Contract that adds or changes the Need: the User's approval, or in autonomous mode the Contract's approved scope. |
| `implemented` | `story`, `req`, `design`: the code exists. Not used by `ac` or `vc`. | The Developer's changed code and passing unit tests, recorded in the Contract. |
| `verified` | Technical evidence exists, nothing more. `req`, `design`: the tests of the Need pass and the review is clean. `ac`, `vc`: the criterion was executed by the Tester or Quality and the result recorded. `story`: the Needs that implement and validate it are verified. | Quality's `proceed` in the Contract naming the evidence. |

There is no status for a retired Need. A Need that is no longer valid is
deleted, together with every link that pointed at it, by the Contract that
retires it; Git holds its history.

Allowed transitions:

```text
draft -> open -> approved -> implemented -> verified
draft -> approved                    ac/vc: approved -> verified
                                     verified -> approved   when a later change reopens the Need
```

A Need never moves to a later status without its evidence, and a Need whose text
changes materially returns to `approved` or `draft` until the evidence exists
again.

## Validation

Validation is the User's decision that a change delivers what was wanted. It is a
decision about one change at one time, so it lives in the Contract's User
validation section, not in a status. Needs end at `verified`.

For each Contract that changes stories or acceptance criteria, the User
validation rows name the `story` and `ac` IDs the User judged and what the User
observed. Before the change is merged, a check compares the Needs the branch
changed with the Contract:

- every changed `story`, `req` and `design` is at least `implemented`;
- every changed `ac` is at least `approved`: it is `verified` when the Contract
  names it, in the User validation rows or in Quality's Test Execution, and
  stays `approved` (defined, not yet run) when it does not;
- every changed `story` appears in the User validation rows, and the User
  validation status is `accepted` or an explicit User delegation.

An `ac` is a journey the User walks or the Tester runs. The Contract chooses which
journeys a change executes, so a changed criterion the Contract does not run is
not forced to `verified`. The requirement and design of that check are
`REQ_REL_NEEDSCHECK` and `DES_REL_NEEDSCHECK`.

## Changing It

Treat an adjustment as technical Contract work. Preserve unrelated project
content, change only the schema surfaces the file already represents, and run the
strict documentation build afterward. Resolve every ontology warning before the
artifact is complete. Reasons for the current shape: the area tree is for
locating impact quickly and therefore stays a tree; validation is kept out of the
statuses because it describes a change, not a Need; and `ac` is limited to
user-observable outcomes so that manual validation stays small.
