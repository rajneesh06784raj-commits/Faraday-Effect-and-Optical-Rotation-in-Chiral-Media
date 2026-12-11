## Pedagogy
<p align="center">
<br>
<b> Experiment : Faraday Effect and Optical Rotation in Chiral Media <a name="top"></a> <br>
</p>

<b>Discipline | Physical Sciences <b> 
:--|:--|
<b> Lab | Optics & Photonics / Basics of Physics <b> 
<b> Experiment| Faraday Effect and Optical Rotation in Chiral Media <b> 


<h4> [1. Focus Area](#LO)
<h4> [2. Learning Objectives ](#LO)
<h4> [3. Instructional Strategy](#IS)
<h4> [4. Task & Assessment Questions](#AQ)
<h4> [5. Simulator Interactions](#SI)
<hr>

<a name="LO"></a>
#### 1. Focus Area : Reinforce theoretical concepts of circular birefringence, natural optical activity, magneto-optical Faraday rotation, and optical non-reciprocity through 3D visualization.

#### 2. Learning Objectives and Cognitive Level

Sr. No | Learning Objective | Cognitive Level | Action Verb
:--|:--|:--|:-:
1. | Understand how linearly polarized light decomposes into LCP and RCP modes in circularly birefringent media. | Understand | Explain
2. | Determine the specific rotation and unknown concentration of chiral solutions (D-Glucose, Sucrose, L-Fructose) using Biot's Law. | Apply / Analyze | Calculate
3. | Measure the Faraday rotation angle in magneto-optical rods/liquids under varying axial magnetic fields to compute the Verdet constant. | Analyze | Measure
4. | Distinguish reciprocal chiral rotation from non-reciprocal Faraday rotation via double-pass retro-reflection testing. | Evaluate | Compare

<br/>
<div align="right">
    <b><a href="#top">↥ back to top</a></b>
</div>
<br/>
<hr>

<a name="IS"></a>
#### 3. Instructional Strategy
###### Name of Instructional Strategy : Inquiry-based 3D Virtual Polarimetry & Guided Discovery
###### Assessment Method: Pretest MCQ, Interactive Observation Table, Live Plotting, and Posttest Evaluation

<u> <b>Description: </b> </u>
<br>
Students interact with a real-time 3D WebGL optical bench featuring a tunable-wavelength laser, input polarizer, chiral sample chamber, electromagnetic solenoid coil, retro-reflection mirror toggle, rotatable analyzer, and photodetector. By manipulating concentration, path length, wavelength, magnetic flux density, and analyzer orientation, learners observe the spatial twisting of the electric field vector $\mathbf{E}(z)$ in 3D space and record quantitative measurements matching real polarimetric instrumentation.

<br/>
<div align="right">
    <b><a href="#top">↥ back to top</a></b>
</div>
<br/>
<hr>

<a name="AQ"></a>
#### 4. Task & Assessment Questions:

Sr. No | Learning Objective | Task to be performed by <br> the student in the simulator | Assessment Questions as per LO & Task
:--|:--|:--|:-:
1. | Determine specific rotation of chiral solution | Select Sucrose or D-Glucose, vary concentration $c$ ($0.05$–$0.40\text{ g/mL}$), rotate Analyzer to find intensity peak/null, log data points. | Does $\theta_{\text{chiral}}$ scale linearly with $c$ and $l$? What is the slope $[\alpha]_\lambda$?
2. | Measure Verdet constant via Faraday effect | Switch to Faraday mode (SF-57 Glass or TGG), sweep $B$ from $-1.5\text{ T}$ to $+1.5\text{ T}$, record rotation angles. | How does reversing magnetic field polarity affect the sense of polarization rotation?
3. | Compare reciprocity vs non-reciprocity | Enable Combined Mode and toggle Double-Pass Mirror ON; measure net exit angle. | Why does the chiral angle cancel to $0^\circ$ while the Faraday angle doubles to $2VBL$?

<div align="right">
    <b><a href="#top">↥ back to top</a></b>
</div>
<br/>
<hr>

<a name="SI"></a>

#### 5. Simulator Interactions:
<br>

Sr.No | What Students will do? | What Simulator will do? | Purpose of the task
:--|:--|:--|:--:
1. | Select experiment mode (Chiral, Faraday, Combined) and medium. | Configures 3D sample tube (amber/clear liquid vs glass/crystal rod inside copper solenoid) and updates optical constants. | Visualize physical apparatus differences between polarimetry and Faraday cells.
2. | Adjust Concentration $c$, Magnetic Field $B$, Path Length $L$, and Wavelength $\lambda$. | Dynamically twists the 3D oscillating electric field vector ribbons along the beam axis and shifts laser color (450–650 nm). | Connect physical parameters directly to circular birefringence $\Delta n$.
3. | Rotate Analyzer wheel ($\phi$) and click "Record Reading". | Updates 3D analyzer orientation, applies Malus's Law intensity on the power meter & detector screen, and logs data + plots $\theta$ graph. | Practice manual optical nulling/peaking and verify Malus's Law.
4. | Toggle Double-Pass Reflection ON. | Renders reflected return ray showing chiral untwisting vs Faraday cumulative twisting. | Demonstrate time-reversal symmetry breaking in magneto-optics.
