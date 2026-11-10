![Monochrome view of a refinery process unit: tall fractionation columns and pipe racks, a mobile crane parked in the foreground, steam drifting from a stack.](/images/blog/phillips-66-wilmington-stop-work-pipe-cut-csb/hero.jpg)

*Image: Barnaby on Unsplash.*

Around 10:30 on the morning of 22 March 2021, a contract worker at the Phillips 66 refinery in Wilmington, California, put down his angle grinder and said no. He'd been cutting into an 18-inch pipe on a unit that was down for turnaround, liquid had run out of the cut, and it smelled like gasoline to him. He used his stop-work authority. That's the thing every induction video tells you to do.

Two hours later, at about 12:30, a different contract worker was sent up to finish the same cut. When he started the grinder, the pipe exploded. He was seriously burned and admitted to hospital.

The US Chemical Safety Board (CSB) tells this story in two pages of its *Incident Reports, Volume 4*, published on 18 February 2026. One man stopped the job. The job didn't stay stopped.

## What the CSB documents

The refinery was shut down for turnaround maintenance. Part of the work was removing a section of carbon steel pipe in the Fluid Catalytic Cracking (FCC) unit, the unit that turns heavy oil into gasoline, so the pipe normally carried gasoline.

Two days earlier, on 20 March, workers had opened a flange on that line to install a blind (a solid metal plate that seals the pipe). About 50 gallons of chemical cleaning water with hydrocarbons in it came out. That was the first sign the line wasn't as empty as the paperwork said.

On the day of the cut, the pipe was blinded at one end. The other end stepped down to a 10-inch section open to the atmosphere, with a small drain line between the blind and the open end. An operator tested the work area for flammable gas: nothing. Operators walked the job with the contractor's supervisor. Then they issued the permit. Quoting the report:

> "The permit stated that the piping was isolated, vented, depressured, and chemically cleaned."

The cut was about 10 feet up, so fire blankets were hung around it to catch sparks.

## The two hours

The contractor started cutting the bottom of the pipe, the four-to-six o'clock position. Liquid flowed out. He stopped. Someone poked a wire into the drain line, which turned out to be plugged, and more fluid ran out. The crew called operations.

Operations came back, re-tested the area for flammable gas, and again found none. Here is the paragraph that matters, verbatim:

> "One of the contract workers invoked his stop-work authority and refused to continue cutting on this piping because the liquid smelled like gasoline. One of the operators described the odor as pine and attributed it to the substance used during chemical cleaning. Ultimately, two operators and a contractor supervisor agreed that the liquid was primarily water."

Three people with more seniority than the man holding the grinder settled the question by smell and by agreement. Nobody flushed the line again. Nobody tested inside the pipe. A gas detector held at the work area measures the air around the pipe, not the vapour trapped inside it.

At 12:30, another contractor was sent up to finish the job. Phillips 66's own investigation later estimated that less than half a gallon of gasoline was involved. Half a gallon, inside a pipe, next to a cutting wheel, was enough.

## What the training card doesn't cover

Every contractor on a refinery today has stop-work authority. It's on the lanyard card. It's in the SCC/VCA refresher our own crews sit every year. The card says: if you think it's unsafe, you can stop, and nobody can punish you for it.

What the card doesn't say is what happens next. Stop-work is a pause button, not a decision. Somebody still has to decide whether the job restarts, and on what evidence. At Wilmington, that decision got made at the foot of the scaffold, by the same people who had signed the permit two hours earlier. The company's investigation put it plainly:

> "...his safety concerns should have been elevated to Phillips 66's operations and maintenance supervisors for help ensuring the job was safe before resuming work – but they were not."

That's the gap. The man who stopped the job did everything right. The system had no step between "worker refuses" and "different worker sent". So the refusal became a staffing problem instead of a safety signal.

The second thing the training skips is the plugged drain. The permit said the line was flushed and drained. It was flushed through a drain that couldn't flow. The UK Health and Safety Executive's isolation guidance, HSG253, names this trap exactly:

> "Fluids which have the potential to foul or plug small-bore pipework can lead to false results (for example the use of drain valves to verify depressurisation may give a false result due to blockages in the drain line). You may need to flush small-bore pipework to prove that it is clear."

A drain that gives nothing is not proof the pipe is empty. It may be proof the drain isn't working. A permit form can't tell those two apart.

![A worker in a face shield and leather gloves runs an angle grinder along a steel beam, a fan of orange sparks flying off the cutting wheel.](/images/blog/phillips-66-wilmington-stop-work-pipe-cut-csb/mid.jpg)

*Image: Josh Beech on Unsplash.*

## The lesson

The CSB's probable cause is one sentence:

> "...the piping segment was not effectively flushed and drained before the contract workers were authorized to cut the piping. Not recognizing the presence of flammable gas contributed to the incident."

On a scaffold, that turns into this.

**If you issue permits or lead a crew:**

- **A stop-work call leaves the work group.** The moment a worker refuses, the restart decision belongs to someone who didn't sign the original permit. If the same people who walked the job are the ones who re-approve it, that isn't an escalation step, it's the first opinion twice.
- **Liquid out of a "drained" line cancels the permit.** Not "pause and re-test the air". Cancel. Re-flush the line, prove the drain flows end to end, and gas-test inside the pipe through an opening, not beside it.
- **Smell is a reason to stop, never a reason to proceed.** "Pine" and "gasoline" were both guesses. Only one of them could kill someone, and that's the one you plan for.

**If you're the one holding the grinder:**

- Stopping was right.
- When the restart comes back as "we talked and it's fine", ask one question: *what did you do differently to the pipe?* If the answer is nothing, the pipe is the same pipe.
- You don't have to be the one who climbs back up. At Wilmington, the man who refused wasn't. The man who was sent instead is the one who got burned. That's the part worth sitting with.

```mermaid
sequenceDiagram
    participant W as Contract worker
    participant O as Unit operators
    participant S as Ops + maintenance supervisors
    W->>O: Stop-work: liquid out of the cut, smells like gasoline
    O->>O: Re-test air at work area (negative)
    Note over W,O: Wilmington stopped here: "primarily water", second worker sent
    O->>S: What should happen: escalate, job stays on hold
    S->>O: Re-flush line, prove drain flows, gas-test inside pipe
    S->>W: New permit, or job cancelled
```

The sequence that was missing had three boxes. None of them cost more than an afternoon. The alternative cost a man his skin.

## Credit and further reading

- **US Chemical Safety Board**, *Incident Reports, Volume 4* (18 February 2026), case 3: Phillips 66, Wilmington, California, 22 March 2021. [PDF](https://www.csb.gov/assets/1/6/incident_reports_volume_4_2026-02-18.pdf). Every date, time, quantity and quotation above comes from this document.
- **HSE guidance HSG253**, [*The safe isolation of plant and equipment*](https://www.hse.gov.uk/pubns/priced/hsg253.pdf), paragraphs 156–171 on draining, venting, purging, flushing and proving.
- From the same CSB volume, our earlier piece on the Martinez turnaround blind: [The Wrong Side of the Valve: The Martinez Blind Lesson](/en/blog/martinez-refining-wrong-flange-turnaround-blind-csb).

Individuals in the CSB material are referred to here by role only.
