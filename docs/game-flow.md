# Game flow (draft 2, after grilling round 2)

Every Phase is a race against time, but only the Admin can advance the Lobby.
Timers fill in defaults for slow Participants; they never advance the Phase.

## Main flow

```mermaid
flowchart TD
    A(["Admin creates Lobby"]) --> B["Participants join with a display name"]
    B --> C{"Admin starts?"}
    C -- "no" --> B
    C -- "yes" --> D["Franchise selection<br/>pick, Lock, Unlock and re-pick until the deadline<br/>first to Lock wins, live taken state"]
    D --> D2["Deadline hit: unlocked Participants get a random free Franchise<br/>bots claim the rest, only after humans have locked"]
    D2 --> E{"Admin advances"}
    E --> F["Auction<br/>empty squads, predetermined base prices<br/>bids race a per-lot timer"]
    F --> F2["Squad of 15 complete or pool exhausted<br/>shortfalls auto-filled"]
    F2 --> G[/"Auction ended: waiting for Admin"/]
    G --> H{"Admin advances"}
    H --> I["Pick Playing XI + Impact Player<br/>batting order, then Lock until the deadline"]
    I --> I2["Deadline hit: auto-picked XI for anyone not locked"]
    I2 --> J[/"Playing XI ended: waiting for Admin"/]
    J --> K{"Admin advances"}
    K --> L["League Phase<br/>whole matches simulated, a result card revealed every 2 to 3 seconds<br/>toss, scores, winner and margin, Man of the Match"]
    L --> LS{"Majority of present Participants vote to skip?"}
    LS -- "yes" --> LR["Fast-forward to the final league table"]
    LS -- "no" --> LF["Play out all league matches"]
    LR --> M[/"League ended: waiting for Admin"/]
    LF --> M
    M --> N{"Does any Participant Franchise qualify?"}
    N -- "yes" --> O{"Admin advances"}
    O --> P["Eliminators, one match at a time<br/>about 20 seconds of condensed events: milestones, wickets, over summaries, result"]
    P --> PK{"Skip this match?<br/>every Participant in it must agree<br/>a lone Participant decides alone"}
    PK -- "yes" --> PR["Match collapses to its result for everyone"]
    PK -- "no" --> PL["Play out the condensed events"]
    PR --> PE
    PL --> PE
    PE{"Any Participant Franchise still alive?"}
    PE -- "yes, more matches to play" --> P
    PE -- "no, last one knocked out" --> PX["Live sim ends early<br/>rest of the bracket resolved silently"]
    PE -- "yes, final played" --> Q
    PX --> Q[/"Eliminators ended: waiting for Admin"/]
    Q --> R{"Admin advances"}
    N -- "no" --> S["Bracket resolved silently"]
    S --> S2[/"No Participant qualified: waiting for Admin"/]
    S2 --> T{"Admin advances"}
    R --> U["Awards<br/>same results for every Participant"]
    T --> U
    U --> V(["Lobby complete"])

    classDef wait fill:#2a2a3a,stroke:#888,stroke-dasharray: 4 3;
    class G,J,M,Q,S2 wait;
```

## Presence rules (applies to every Phase)

```mermaid
flowchart TD
    X["Participant connection drops"] --> Y{"Back within the grace period?"}
    Y -- "yes, refresh or flaky network" --> Z["Rejoin as the same Participant"]
    Y -- "no, or chose Leave" --> W["A bot takes over the Franchise<br/>the Participant can never rejoin"]
    W --> AA{"Was it the Admin?"}
    AA -- "yes" --> AB["Admin role passes to another human Participant"]
    AA -- "no" --> AC["Game carries on"]
    AB --> AD{"Any human Participants left?"}
    AD -- "no" --> AE(["Lobby ends"])
    AD -- "yes" --> AC
```

## Release map

| Release | Screens |
|---|---|
| v1 | Home (create/join), Lobby (waiting) |
| v1.1 | Franchise selection, Auction, Auction ended, Pick Playing XI, Playing XI ended |
| v1.2 | League simulation, League ended (incl. "nobody qualified") |
| v1.3 | Eliminators simulation, Eliminators ended |
| v1.4 | Awards |

Franchise selection is a Phase of its own in the flow, but its screen is not in your original v1 list; I've put it under v1.1 until you say otherwise.
