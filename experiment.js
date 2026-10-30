const jsPsych = initJsPsych({
    on_finish: function () {
        // Display the recorded trials so you can inspect the bisection steps.
        jsPsych.data.displayData('json');
    }
});

// The constent values
const amount = 100;
const numberOfChoices = 6;

// Probabilities are stored from 0 to 1, and shown as percentages.
let lowerBound = 0;
let upperBound = 1;
let choiceNumber = 0;
let probability;
let riskyOnLeft;
let delay_months; // To show the delay in stimuli

// For elicitation
let elict_idx_gain = 0;
let p_hat_positive = new Array(5);

const instructions = {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `
        <h2>Risk–delay bisection demo</h2>
        <p>Choose between a chance of gaining £${amount} now
        (otherwise £0) or gaining £${amount} for certain in several months.</p>
        <p>Press <kbd>F</kbd> to choose the left option.<br>
        Press <kbd>J</kbd> to choose the right option.</p>
        <p>The payment options may switch sides on each choice.</p>
        <p>Press <kbd>Enter</kbd> to begin.</p>
    `,
    choices: ['Enter']
};

const choice_gain = {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: function () {
        let delay_months = jsPsych.evaluateTimelineVariable('delay');
        console.log('delay_months: ', delay_months);
        riskyOnLeft = jsPsych.randomization.sampleWithoutReplacement([true, false], 1)[0];
        probability = (lowerBound + upperBound) / 2;

        const riskyOption = `Gain £${amount} with ${Math.ceil(probability * 100)}% chance now`;
        const delayedOption = `Gain £${amount} for certain in ${delay_months} months`;

        return `
            <p>Choice ${choiceNumber + 1} of ${numberOfChoices}</p>
            <div class="choice-options">
                <div class="choice-option">
                    <p>${riskyOnLeft ? riskyOption : delayedOption}</p>
                    <p><kbd>F</kbd></p>
                </div>
                <div class="choice-option">
                    <p>${riskyOnLeft ? delayedOption : riskyOption}</p>
                    <p><kbd>J</kbd></p>
                </div>
            </div>
            <p>Which would you prefer?</p>
        `;
    },
    choices: ['f', 'j'],
    on_finish: function (data) {
        const choseLeft = jsPsych.pluginAPI.compareKeys(data.response, 'f');
        delay_months = jsPsych.evaluateTimelineVariable('delay');
        // Translate the chosen side into the payment type before updating bounds.
        const choseRisky = choseLeft === riskyOnLeft;
        data.task = 'bisection_choice';
        data.amount = amount;
        data.delay_months = delay_months;
        data.choice_number = choiceNumber + 1;
        data.probability = probability;
        data.lower_before = lowerBound;
        data.upper_before = upperBound;
        data.chose_risky = choseRisky;
        data.risky_side = riskyOnLeft ? 'left' : 'right';
        data.chosen_side = choseLeft ? 'left' : 'right';

        // Risky preferred: try a LOWER probability next time.
        // Delayed preferred: try a HIGHER probability next time.
        if (choseRisky) {
            upperBound = probability;
        } else {
            lowerBound = probability;
        }

        data.lower_after = lowerBound;
        data.upper_after = upperBound;
        choiceNumber += 1;
    }
};

const bisec_one_pair_gain = {
    timeline: [choice_gain],
    loop_function: function () {
        return choiceNumber < numberOfChoices;
    },
    on_timeline_finish: function () {
        p_hat_positive[elict_idx_gain] = (lowerBound + upperBound) / 2;
        console.log('p_hat_positive', p_hat_positive);

        // Reset
        lowerBound = 0;
        upperBound = 1;
        choiceNumber = 0;
        elict_idx_gain = elict_idx_gain + 1;
    }
};

// const result = {
//     type: jsPsychHtmlKeyboardResponse,
//     stimulus: function () {
//         delay_months = jsPsych.evaluateTimelineVariable('delay');
//         const estimate = (lowerBound + upperBound) / 2;
//         return `
//             <h2>Demo result: ${delay_months} months</h2>
//             <p>Final probability interval: ${lowerBound * 100}% to ${upperBound * 100}%.</p>
//             <p>Estimated indifference probability (interval midpoint): ${estimate * 100}%.</p>
//             <p>This is an approximation assuming consistent preferences:
//             higher chances of the same payment are preferred.</p>
//             <p>Press Enter to inspect the recorded data.</p>
//         `;
//     },
//     choices: ['Enter'],
//     on_finish: function (data) {
//         delay_months = jsPsych.evaluateTimelineVariable('delay');
//         data.task = 'bisection_gain';
//         data.delay_months = delay_months;
//         data.lower_bound = lowerBound;
//         data.upper_bound = upperBound;
//         data.estimated_probability = (lowerBound + upperBound) / 2;
//     }
// };

var elicit_procedure = {
    timeline: [bisec_one_pair_gain, result],
    timeline_variables: [
        { delay: 3 },
        { delay: 6 },
        { delay: 12 },
        { delay: 24 },
        { delay: 48 }
    ]
}

// Practice extension: repeat the bisection for [3, 6, 12, 24, 48],
// resetting both bounds and choiceNumber before starting each delay.
jsPsych.run([instructions, elicit_procedure]);
