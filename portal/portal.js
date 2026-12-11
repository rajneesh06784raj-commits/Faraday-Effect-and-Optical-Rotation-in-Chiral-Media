(function () {
  "use strict";

  // Embedded fallback quizzes synced with experiment/pretest.json & experiment/posttest.json
  // so that quizzes work seamlessly even when opened directly via file:// without a local HTTP server.
  const FALLBACK_QUIZZES = {
    pretest: {
      title: "Pre-Test: Faraday Effect and Optical Rotation",
      questions: [
        {
          id: 1,
          question: "What is polarization of light?",
          options: [
            "Bending of light",
            "Restriction of electric field vibrations to a particular direction",
            "Reflection of light",
            "Change in frequency of light"
          ],
          correctAnswer: 1,
          explanation: "Polarization is the restriction of the electric field vibrations of light to a particular direction."
        },
        {
          id: 2,
          question: "Which type of wave can exhibit polarization?",
          options: [
            "Longitudinal waves only",
            "Transverse waves",
            "Sound waves in air",
            "All mechanical waves"
          ],
          correctAnswer: 1,
          explanation: "Polarization is a characteristic property of transverse waves."
        },
        {
          id: 3,
          question: "What is the function of a polarizer?",
          options: [
            "To increase temperature",
            "To produce plane-polarized light",
            "To generate a magnetic field",
            "To measure electrical resistance"
          ],
          correctAnswer: 1,
          explanation: "A polarizer transmits the electric field component along its transmission axis."
        },
        {
          id: 4,
          question: "Who discovered the Faraday Effect?",
          options: [
            "Isaac Newton",
            "Michael Faraday",
            "Albert Einstein",
            "James Clerk Maxwell"
          ],
          correctAnswer: 1,
          explanation: "Michael Faraday discovered the magneto-optical effect in 1845."
        },
        {
          id: 5,
          question: "What causes the Faraday Effect?",
          options: [
            "External magnetic field",
            "Sound waves",
            "Gravitational force",
            "Air pressure"
          ],
          correctAnswer: 0,
          explanation: "The Faraday Effect is caused by the interaction of light with a material under an applied magnetic field."
        },
        {
          id: 6,
          question: "What are chiral materials?",
          options: [
            "Materials that absorb all light",
            "Materials whose structures cannot be superimposed on their mirror images",
            "Materials that always produce magnetic fields",
            "Materials that reflect all light"
          ],
          correctAnswer: 1,
          explanation: "Chiral structures are not superimposable on their mirror images."
        },
        {
          id: 7,
          question: "What is optical activity?",
          options: [
            "Absorption of sound",
            "Rotation of the plane of polarized light",
            "Reflection of magnetic waves",
            "Production of heat"
          ],
          correctAnswer: 1,
          explanation: "Optical activity is the ability of an optically active medium to rotate the plane of polarized light."
        },
        {
          id: 8,
          question: "Which instrument is used to measure optical rotation?",
          options: [
            "Ammeter",
            "Voltmeter",
            "Polarimeter",
            "Thermometer"
          ],
          correctAnswer: 2,
          explanation: "A polarimeter is used to measure the angle of optical rotation."
        },
        {
          id: 9,
          question: "Does natural optical rotation require an external magnetic field?",
          options: [
            "Yes, always",
            "No",
            "Only at high temperature",
            "Only in metals"
          ],
          correctAnswer: 1,
          explanation: "Natural optical rotation is caused by molecular chirality and does not require an external magnetic field."
        },
        {
          id: 10,
          question: "What does the term polarization direction describe?",
          options: [
            "Direction of electric field oscillation",
            "Direction of gravitational force",
            "Direction of sound propagation",
            "Direction of heat flow"
          ],
          correctAnswer: 0,
          explanation: "For linearly polarized light, the electric field oscillates along a fixed transverse direction."
        }
      ]
    },
    posttest: {
      title: "Post-Test: Faraday Effect and Optical Rotation",
      questions: [
        {
          id: 1,
          question: "Which mathematical expression represents the Faraday Effect?",
          options: [
            "θF = VBL",
            "F = ma",
            "V = IR",
            "P = VI"
          ],
          correctAnswer: 0,
          explanation: "Faraday rotation is proportional to the Verdet constant, magnetic flux density and optical path length."
        },
        {
          id: 2,
          question: "What is the physical significance of the Verdet constant?",
          options: [
            "It represents electrical conductivity",
            "It represents the strength of magnetically induced optical rotation",
            "It measures temperature",
            "It represents the speed of light"
          ],
          correctAnswer: 1,
          explanation: "The Verdet constant indicates how strongly a material produces Faraday rotation under a magnetic field."
        },
        {
          id: 3,
          question: "What happens to the signed Faraday rotation when the magnetic field direction is reversed?",
          options: [
            "It remains unchanged",
            "Its sign reverses",
            "It always becomes zero",
            "It becomes natural optical rotation"
          ],
          correctAnswer: 1,
          explanation: "Faraday rotation reverses its sign when the direction of the applied magnetic field is reversed."
        },
        {
          id: 4,
          question: "Which property of a material is responsible for natural optical activity?",
          options: [
            "Electrical resistance",
            "Molecular chirality",
            "Density only",
            "Magnetic permeability only"
          ],
          correctAnswer: 1,
          explanation: "Natural optical activity is associated with the chiral structure of the material."
        },
        {
          id: 5,
          question: "Which formula is used to calculate specific rotation?",
          options: [
            "[α] = α / lc",
            "V = IR",
            "θ = VBL",
            "I = I0 cos²θ"
          ],
          correctAnswer: 0,
          explanation: "Specific rotation is obtained by dividing observed rotation by the product of sample length and concentration under the stated convention."
        },
        {
          id: 6,
          question: "What happens to natural optical rotation when the concentration of a solution increases, keeping other conditions constant?",
          options: [
            "It generally increases proportionally",
            "It always becomes zero",
            "It becomes independent of concentration",
            "It changes into Faraday rotation"
          ],
          correctAnswer: 0,
          explanation: "For a given optically active solution under fixed conditions, observed rotation is proportional to concentration."
        },
        {
          id: 7,
          question: "Which law describes the intensity of light transmitted through an analyzer?",
          options: [
            "Newton's Law",
            "Ohm's Law",
            "Malus's Law",
            "Hooke's Law"
          ],
          correctAnswer: 2,
          explanation: "Malus's Law states that transmitted intensity is proportional to the square of the cosine of the angle between the polarization axes."
        },
        {
          id: 8,
          question: "Which phenomenon is non-reciprocal?",
          options: [
            "Natural optical rotation",
            "Faraday Effect",
            "Ordinary reflection",
            "Ordinary refraction"
          ],
          correctAnswer: 1,
          explanation: "The Faraday Effect is non-reciprocal because the rotation does not simply cancel when the light propagation direction is reversed."
        },
        {
          id: 9,
          question: "Which instrument is commonly used to determine the optical rotation of a chiral solution?",
          options: [
            "Barometer",
            "Polarimeter",
            "Ammeter",
            "Speedometer"
          ],
          correctAnswer: 1,
          explanation: "A polarimeter measures the rotation of plane-polarized light caused by an optically active sample."
        },
        {
          id: 10,
          question: "Which of the following is an application of the Faraday Effect?",
          options: [
            "Optical isolators",
            "Simple thermometers",
            "Mechanical clocks",
            "Water filtration"
          ],
          correctAnswer: 0,
          explanation: "Faraday rotation is used in optical isolators to control the direction of light propagation and reduce unwanted optical feedback."
        }
      ]
    }
  };

  // Section Navigation
  const navLinks = document.querySelectorAll(".vl-nav-link");
  const sections = document.querySelectorAll(".vl-section");

  function switchSection(sectionId) {
    const valid = document.getElementById(`sec-${sectionId}`);
    if (!valid) sectionId = "aim";

    navLinks.forEach((link) => {
      link.classList.toggle("active", link.dataset.section === sectionId);
    });
    sections.forEach((sec) => {
      sec.classList.toggle("active", sec.id === `sec-${sectionId}`);
    });
  }

  document.querySelectorAll("[data-section]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      const sec = el.dataset.section;
      window.location.hash = sec;
      switchSection(sec);
    });
  });

  window.addEventListener("hashchange", () => {
    const hash = window.location.hash.replace("#", "") || "aim";
    switchSection(hash);
  });

  // Hamburger Sidebar Toggle
  const toggleBtn = document.getElementById("sidebar-toggle");
  const layoutEl = document.getElementById("vl-layout");
  toggleBtn.addEventListener("click", () => {
    layoutEl.classList.toggle("sidebar-collapsed");
  });

  function normalizeQuestion(q) {
    if (Array.isArray(q.options)) {
      const letters = ["A", "B", "C", "D", "E", "F"];
      return {
        question: q.question,
        items: q.options.map((text, idx) => ({
          key: String(idx),
          label: letters[idx] || String(idx + 1),
          text
        })),
        correctKey: String(q.correctAnswer),
        getExplanation: (chosenKey, isCorrect) =>
          q.explanation || (isCorrect ? "Correct!" : `Correct option: ${letters[q.correctAnswer] || q.correctAnswer}`)
      };
    }
    const entries = Object.entries(q.answers || {});
    return {
      question: q.question,
      items: entries.map(([key, text]) => ({
        key,
        label: key.toUpperCase(),
        text
      })),
      correctKey: String(q.correctAnswer),
      getExplanation: (chosenKey, isCorrect) =>
        (q.explanations && q.explanations[chosenKey]) ||
        q.explanation ||
        (isCorrect ? "Correct!" : `Correct answer: ${String(q.correctAnswer).toUpperCase()}`)
    };
  }

  // Load and render Quizzes (HTTP fetch first, fallback for file://)
  async function initQuiz(kind, containerId) {
    const container = document.getElementById(containerId);
    let data = FALLBACK_QUIZZES[kind];
    try {
      const resp = await fetch(`./experiment/${kind}.json`);
      if (resp.ok) {
        data = await resp.json();
      }
    } catch (_err) {
      // Running over file:// or offline: use embedded JSON
    }

    const questions = (data.questions || []).map(normalizeQuestion);
    container.innerHTML =
      questions
        .map((q, idx) => {
          const optsHtml = q.items
            .map(
              (item) => `
              <label class="quiz-opt">
                <input type="radio" name="${kind}-q-${idx}" value="${item.key}" />
                <span><b>${item.label}.</b> ${item.text}</span>
              </label>`
            )
            .join("");
          return `
            <div class="quiz-q" data-qidx="${idx}">
              <div class="quiz-q-title">Q${idx + 1}. ${q.question}</div>
              ${optsHtml}
              <div class="quiz-exp" id="${kind}-exp-${idx}"></div>
            </div>`;
        })
        .join("") +
      `<div class="quiz-actions">
        <button type="button" class="vl-btn-primary" id="${kind}-submit">Submit Quiz</button>
        <span class="quiz-score" id="${kind}-score"></span>
      </div>`;

    document.getElementById(`${kind}-submit`).addEventListener("click", () => {
      let score = 0;
      questions.forEach((q, idx) => {
        const checked = container.querySelector(`input[name="${kind}-q-${idx}"]:checked`);
        const expEl = document.getElementById(`${kind}-exp-${idx}`);
        if (!checked) {
          expEl.className = "quiz-exp bad";
          expEl.textContent = "Please select an option.";
          return;
        }
        const chosen = checked.value;
        const isCorrect = chosen === q.correctKey;
        if (isCorrect) score++;
        expEl.className = `quiz-exp ${isCorrect ? "ok" : "bad"}`;
        expEl.innerHTML = q.getExplanation(chosen, isCorrect);
      });
      document.getElementById(`${kind}-score`).textContent = `Score: ${score} / ${questions.length}`;
    });
  }

  initQuiz("pretest", "pretest-container");
  initQuiz("posttest", "posttest-container");

  // Feedback form
  document.getElementById("feedback-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("fb-name").value.trim() || "Student";
    document.getElementById("fb-status").textContent = `Thank you, ${name}! Your feedback has been recorded for this session.`;
    e.target.reset();
  });

  // Initial route
  const initialHash = window.location.hash.replace("#", "") || "aim";
  switchSection(initialHash);
})();
