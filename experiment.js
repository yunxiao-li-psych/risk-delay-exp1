// Local previews download a CSV. Hosted runs use Pavlovia sessions and saving.
const localPreview = window.location.protocol === 'file:'
    || ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
let pavloviaFailed = false;

const jsPsych = initJsPsych({
    on_finish: function () {
        if (pavloviaFailed) return;
        if (localPreview) {
            jsPsych.data.get().localSave('csv', `risk_delay_${participantId}.csv`);
        }
        jsPsych.getDisplayElement().innerHTML =
            '<p>Thank you for taking part. The experiment is complete.</p>'
            + '<p>You may now close this window.</p>';
    }
});

const participantId = new URLSearchParams(window.location.search).get('participant')
    || jsPsych.randomization.randomID(12);
jsPsych.data.addProperties({ participant_id: participantId });

function handlePavloviaError(error) {
    pavloviaFailed = true;
    console.error('Pavlovia connection or saving error:', error);
    // Stop the experiment instead of continuing after a failed connection/upload.
    jsPsych.abortExperiment(
        '<p>We could not connect to the experiment server or confirm that your data were saved.</p>'
        + '<p>Please contact the researcher before closing this window.</p>'
    );
}

const pavlovia_init = {
    type: jsPsychPavlovia,
    command: 'init',
    participantId: participantId,
    errorCallback: handlePavloviaError
};

const pavlovia_finish = {
    type: jsPsychPavlovia,
    command: 'finish',
    participantId: participantId,
    errorCallback: handlePavloviaError
};

// The constent values
const amount = 100;
const numberOfChoices = 6;

// Reset after each indifferent pair
let lowerBound = 0;
let upperBound = 1;
let choiceNumber = 0;


let probability; // The presented probability for each choice
let delay_months; // The presented delay for each choice
let riskyOnLeft = jsPsych.randomization.sampleWithoutReplacement([true, false], 1)[0]; // Randomise the position of the risky event
let largerOnLeft; // For the attention check, a boolean value, whether the sooner option is on the left
let selectedSide; // 'left' or 'right'; reset before each choice.
let attentionCheckChoiceNumber; // The choice number of attention check
let delay_levels = [3, 6, 12, 24, 48];
let rand_delay_idx = 1; // Math.floor(Math.random() * 6) // Randomly select a delay for the emotional strength task

let emo_rel_delay_stronger; // which domain do people have a stronger emotion in gain or loss
let emo_rel_risk_stronger;

// For elicitation
let elicit_idx_gain = 0;
let p_hat_gain = new Array(5);
let elicit_idx_loss = 0;
let p_hat_loss = new Array(5);

const instruction_gain = {
    type: jsPsychHtmlButtonResponse,
    stimulus: `
        <div style="text-align: left; width: 864px">
            In this block, you will choose between <br>
            <b>gaining</b> £${amount} with a probability immediately (otherwise £0)<br>
            or <b>gaining</b> £${amount} for certain in several months.</p>
            <p>Click an option to select it. You can change your selection before clicking Continue.</p>
        <p>Some choices compare two certain payments at different times.</p>
            <p>Click Continue when you are ready.</p>
        </div>
    `,
    choices: ['Continue']
};

// Show only a centered cross for two seconds; no response can end this trial.
const fixation = {
    type: jsPsychHtmlKeyboardResponse,
    //stimulus: '<div class="fixation-cross">+</div>',
    stimulus: '',
    choices: 'NO_KEYS',
    trial_duration: 1000,
    data: { task: 'fixation' }
};

// Both normal choices and attention checks use the same clickable layout.
function renderChoiceOptions(leftOption, rightOption) {
    return `
        <p>Select the box matching your preference.</p>
        <div class="choice-options">
            <button type="button" class="choice-option" data-side="left" aria-pressed="false">
                ${leftOption}
            </button>
            <button type="button" class="choice-option" data-side="right" aria-pressed="false">
                ${rightOption}
            </button>
        </div>
    `;
}

const choice_gain = {
    type: jsPsychHtmlButtonResponse,
    stimulus: function () {
        delay_months = jsPsych.evaluateTimelineVariable('delay');
        probability = (lowerBound + upperBound) / 2;

        const riskyOption = `Gain £${amount} with ${Math.ceil(probability * 100)}% chance now`;
        const delayedOption = `Gain £${amount} for certain in ${delay_months} months`;

        return renderChoiceOptions(
            riskyOnLeft ? riskyOption : delayedOption,
            riskyOnLeft ? delayedOption : riskyOption
        );
    },
    choices: ['Continue'],
    button_layout: 'grid',
    button_html: function (label) {
        return `<button type="button" id="choice-submit" class="jspsych-btn" disabled>${label}</button>`;
    },
    on_load: function () {
        selectedSide = null;
        const display = jsPsych.getDisplayElement();
        const options = display.querySelectorAll('.choice-option');
        const submit = display.querySelector('#choice-submit');
        display.querySelector('#jspsych-html-button-response-btngroup').classList.add('choice-actions');

        options.forEach(function (option) {
            option.addEventListener('click', function () {
                selectedSide = option.dataset.side;
                // Highlight only the current selection; allow changing it before submission.
                options.forEach(function (otherOption) {
                    const selected = otherOption === option;
                    otherOption.classList.toggle('selected', selected);
                    otherOption.setAttribute('aria-pressed', String(selected));
                });
                submit.disabled = false;
            });
        });
    },
    on_finish: function (data) {
        // data.response is the Continue button index (0); selectedSide identifies the option.
        // The plugin's rt measures time from display until submission.
        const choseLeft = selectedSide === 'left';
        // Translate the chosen side into the payment type before updating bounds.
        const choseRisky = choseLeft === riskyOnLeft;
        data.task = 'bisection_choice';
        data.amount = amount;
        data.delay_months = jsPsych.evaluateTimelineVariable('delay');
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

const attention_check_gain = {
    // Reuse the selection highlight and Continue button, but replace the stimulus
    // and on_finish so this check never updates the bisection bounds or counter.
    ...choice_gain,
    stimulus: function () {
        largerOnLeft = jsPsych.randomization.sampleWithoutReplacement([true, false], 1)[0];
        const largerOption = `Gain £${amount * 2} for certain in 6 months`;
        const smallerOption = `Gain £${amount} for certain in 6 months`;
        return renderChoiceOptions(
            largerOnLeft ? largerOption : smallerOption,
            largerOnLeft ? smallerOption : largerOption,
        );
    },
    on_finish: function (data) {
        const choseLarger = (selectedSide === 'left') === largerOnLeft;
        data.task = 'attention_check';
        data.amount = amount;
        data.delay_months = jsPsych.evaluateTimelineVariable('delay');
        data.before_choice_number = choiceNumber + 1;
        data.larger_side = largerOnLeft ? 'left' : 'right';
        data.chosen_side = selectedSide;
        data.chosen_amount = choseLarger ? amount * 2 : amount;
        data.attention_passed = choseLarger;
        console.log('attention passed:', choseLarger);
    }
};

const optional_attention_check = {
    timeline: [fixation, attention_check_gain],
    conditional_function: function () {
        return jsPsych.evaluateTimelineVariable('delay') === 6
            && choiceNumber + 1 === attentionCheckChoiceNumber;
    }
};

const bisec_one_pair_gain = {
    timeline: [optional_attention_check, fixation, choice_gain],
    on_timeline_start: function () {
        // Draw once per block, not on every loop: one extra check before a
        // randomly selected bisection choice (1 through numberOfChoices).
        attentionCheckChoiceNumber = jsPsych.evaluateTimelineVariable('delay') === 6
            ? jsPsych.randomization.randomInt(1, numberOfChoices)
            : null;
    },
    loop_function: function () {
        return choiceNumber < numberOfChoices;
    },
    on_timeline_finish: function () {
        p_hat_gain[elicit_idx_gain] = (lowerBound + upperBound) / 2;
        console.log('p_hat_gain', p_hat_gain);
        jsPsych.data.get().addToLast({
            p_hat: (lowerBound + upperBound) / 2
        })

        // Reset
        lowerBound = 0;
        upperBound = 1;
        choiceNumber = 0;
        elicit_idx_gain += 1;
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

// The block of eliciting indifferece pairs for gains
var block_elicit_gain = {
    timeline: [instruction_gain, {
        timeline: [bisec_one_pair_gain],
        timeline_variables: [
            { delay: 3 },
            { delay: 6 },
            { delay: 12 }
            // { delay: 24 },
            // { delay: 48 }
        ]
    }]
};

const instruction_loss = {
    type: jsPsychHtmlButtonResponse,
    stimulus: `
        <div style="text-align: left; width: 864px">
            <p>In this block, you will choose between <br>
            <b>losing</b> £${amount} with a probability immediately (otherwise £0)<br>
            or <b>losing</b> £${amount} for certain in several months.</p>
            <p>Click an option to select it. You can change your selection before clicking Continue.</p>
        <p>Some choices compare two certain payments at different times.</p>
            <p>Click Continue when you are ready.</p>
        </div>
    `,
    choices: ['Continue']
};

const choice_loss = {
    type: jsPsychHtmlButtonResponse,
    stimulus: function () {
        delay_months = jsPsych.evaluateTimelineVariable('delay');
        probability = (lowerBound + upperBound) / 2;

        const riskyOption = `Loss £${amount} with ${Math.ceil(probability * 100)}% chance now`;
        const delayedOption = `Loss £${amount} for certain in ${delay_months} months`;

        return renderChoiceOptions(
            riskyOnLeft ? riskyOption : delayedOption,
            riskyOnLeft ? delayedOption : riskyOption
        );
    },
    choices: ['Continue'],
    button_layout: 'grid',
    button_html: function (label) {
        return `<button type="button" id="choice-submit" class="jspsych-btn" disabled>${label}</button>`;
    },
    on_load: function () {
        selectedSide = null;
        const display = jsPsych.getDisplayElement();
        const options = display.querySelectorAll('.choice-option');
        const submit = display.querySelector('#choice-submit');
        display.querySelector('#jspsych-html-button-response-btngroup').classList.add('choice-actions');

        options.forEach(function (option) {
            option.addEventListener('click', function () {
                selectedSide = option.dataset.side;
                // Highlight only the current selection; allow changing it before submission.
                options.forEach(function (otherOption) {
                    const selected = otherOption === option;
                    otherOption.classList.toggle('selected', selected);
                    otherOption.setAttribute('aria-pressed', String(selected));
                });
                submit.disabled = false;
            });
        });
    },
    on_finish: function (data) {
        // data.response is the Continue button index (0); selectedSide identifies the option.
        // The plugin's rt measures time from display until submission.
        const choseLeft = selectedSide === 'left';
        // Translate the chosen side into the payment type before updating bounds.
        const choseRisky = choseLeft === riskyOnLeft;
        data.task = 'bisection_choice';
        data.amount = -1 * amount;
        data.delay_months = jsPsych.evaluateTimelineVariable('delay');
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

const attention_check_loss = {
    // Reuse the selection highlight and Continue button, but replace the stimulus
    // and on_finish so this check never updates the bisection bounds or counter.
    ...choice_loss,
    stimulus: function () {
        largerOnLeft = jsPsych.randomization.sampleWithoutReplacement([true, false], 1)[0];
        const largerOption = `Loss £${amount * 2} for certain in 12 months`;
        const smallerOption = `Loss £${amount} for certain in 12 months`;
        return renderChoiceOptions(
            largerOnLeft ? largerOption : smallerOption,
            largerOnLeft ? smallerOption : largerOption,
        );
    },
    on_finish: function (data) {
        const choseLarger = (selectedSide === 'left') === largerOnLeft;
        data.task = 'attention_check';
        data.delay_months = jsPsych.evaluateTimelineVariable('delay');
        data.before_choice_number = choiceNumber + 1;
        data.larger_side = largerOnLeft ? 'left' : 'right';
        data.chosen_side = selectedSide;
        data.chosen_amount = choseLarger ? -1 * amount * 2 : -1 * amount;
        data.attention_passed = 1 - choseLarger;
        console.log('attention passed:', 1 - choseLarger);
    }
};

const optional_attention_check_loss = {
    timeline: [fixation, attention_check_loss],
    conditional_function: function () {
        return jsPsych.evaluateTimelineVariable('delay') === 12
            && choiceNumber + 1 === attentionCheckChoiceNumber;
    }
};

const bisec_one_pair_loss = {
    timeline: [optional_attention_check_loss, fixation, choice_loss],
    on_timeline_start: function () {
        // Draw once per block, not on every loop: one extra check before a
        // randomly selected bisection choice (1 through numberOfChoices).
        attentionCheckChoiceNumber = jsPsych.evaluateTimelineVariable('delay') === 12
            ? jsPsych.randomization.randomInt(1, numberOfChoices)
            : null;
    },
    loop_function: function () {
        return choiceNumber < numberOfChoices;
    },
    on_timeline_finish: function (data) {
        p_hat_loss[elicit_idx_loss] = (lowerBound + upperBound) / 2;
        console.log('p_hat_loss', p_hat_loss);
        jsPsych.data.get().addToLast({
            p_hat: (lowerBound + upperBound) / 2
        })
        // Reset
        lowerBound = 0;
        upperBound = 1;
        choiceNumber = 0;
        elicit_idx_loss += 1;
    }
};


// The block of eliciting indifferece pairs for losses
var block_elicit_loss = {
    timeline: [instruction_loss, {
        timeline: [bisec_one_pair_loss],
        timeline_variables: [
            { delay: 3 },
            { delay: 6 },
            { delay: 12 }
            // { delay: 24 },
            // { delay: 48 }
        ]
    }]
};

var elicitation_process = {
    timeline: jsPsych.randomization.shuffle([block_elicit_gain, block_elicit_loss]) // randomise the order of gain and loss
}

var instruction_emo = {
    type: jsPsychHtmlButtonResponse,
    stimulus: `
    <div style = "text-align: left; width: 864px">
    <p>In this block, you will provide your emotional strength to risk and probability.</p>
    <p> Click Continue when you are ready.</p>
    </div>
    `,
    choices: ['Continue']
};

var emo_abs_delay_gain_choice = {
    type: jsPsychSurveyMultiChoice,
    questions: [
        {
            prompt: `
            <div style = "text-align: left; width: 864px">
            <p>Imagine that you will definitely <b>gain</b> £${amount} in ${delay_levels[rand_delay_idx]} months.</p>
            <p>If this event were ${delay_levels[rand_delay_idx]} months away, would the anticipation be psychologically 
            pleasurable or displeasurable? In other words, how would you feel while waiting for it?</p>
            </div>
            `,
            options: ['Like the feeling of waiting', 'Dislike the feeling of waiting'],
            name: "emo_abs_delay_gain_yesno",
            required: true
        }
    ],
    on_finish: function (data) {
        data.task = 'emo_abs_delay_gain_choice';
        const answer = data.response.emo_abs_delay_gain_yesno;
        data.emo_abs_sign = answer === 'Like the feeling of waiting' ? 1 : -1;
    }
};

var emo_abs_delay_gain_slider = {
    type: jsPsychHtmlSliderResponse,
    stimulus: `
    <div style = "text-align: left; width: 864px">
    <p>Imagine that you will definitely <b>gain</b> £${amount} in ${delay_levels[rand_delay_idx]} months.</p>
    <p>How strongly would anticipating this event affect your feelings while waiting for the event?</p>
    </div>
    `,
    labels: ['0 Not at all', '50 Strongly', '100 Extremely'],
    require_movement: true,
    on_finish: function (data) {
        data.task = 'emo_abs_delay_gain_slider'
    }
};

var emo_abs_delay_gain = {
    timeline: [emo_abs_delay_gain_choice, emo_abs_delay_gain_slider]
};


var emo_abs_delay_loss_choice = {
    type: jsPsychSurveyMultiChoice,
    questions: [
        {
            prompt: `
            <div style = "text-align: left; width: 864px">
            <p>Imagine that you will definitely <b>lose</b> £${amount} in ${delay_levels[rand_delay_idx]} months.</p>
            <p>If this event were ${delay_levels[rand_delay_idx]} months away, would the anticipation be psychologically 
            pleasurable or displeasurable? In other words, how would you feel while waiting for it?</p>
            </div>
            `,
            options: ['Like the feeling of waiting', 'Dislike the feeling of waiting'],
            name: "emo_abs_delay_loss_yesno",
            required: true
        }
    ],
    on_finish: function (data) {
        data.task = 'emo_abs_delay_loss_choice';
        const answer = data.response.emo_abs_delay_loss_yesno;
        data.emo_abs_sign = answer === 'Like the feeling of waiting' ? 1 : -1;
    }
};

var emo_abs_delay_loss_slider = {
    type: jsPsychHtmlSliderResponse,
    stimulus: `
    <div style = "text-align: left; width: 864px">
    <p>Imagine that you will definitely <b>lose</b> £${amount} in ${delay_levels[rand_delay_idx]} months.</p>
    <p>How strongly would anticipating this event affect your feelings while waiting for the event?</p>
    </div>
    `,
    labels: ['0 Not at all', '50 Strongly', '100 Extremely'],
    require_movement: true,
    on_finish: function (data) {
        data.task = 'emo_abs_delay_loss_slider'
    }
};

var emo_abs_delay_loss = {
    timeline: [emo_abs_delay_loss_choice, emo_abs_delay_loss_slider]
};


var emo_abs_risk_gain_choice = {
    type: jsPsychSurveyMultiChoice,
    questions: [
        {
            prompt: function () {
                return `
            <div style = "text-align: left; width: 864px">
            <p>Imagine that you will <b>gain</b> £${amount} with ${Math.ceil(p_hat_gain[rand_delay_idx] * 100)}% chance.</p>
            <p>If the chance of the event were ${Math.ceil(p_hat_gain[rand_delay_idx] * 100)}%, would the anticipation be psychologically 
            pleasurable or displeasurable? In other words, how would you feel before the chance is resolved?</p>
            </div>
            `;
            },
            options: ['Like the feeling of waiting', 'Dislike the feeling of waiting'],
            name: "emo_abs_risk_gain_yesno",
            required: true
        }
    ],
    on_finish: function (data) {
        data.task = 'emo_abs_risk_gain_choice';
        const answer = data.response.emo_abs_risk_gain_yesno;
        data.emo_abs_sign = answer === 'Like the feeling of waiting' ? 1 : -1;
    }
};

var emo_abs_risk_gain_slider = {
    type: jsPsychHtmlSliderResponse,
    stimulus: function () {
                return `
    <div style = "text-align: left; width: 864px">
    <p>Imagine that you will <b>gain</b> £${amount} with ${Math.ceil(p_hat_gain[rand_delay_idx] * 100)}% chance.</p>
    <p>How strongly would anticipating this event affect your feelings before the chance is resolved?</p>
    </div>
    `;
            },
    labels: ['0 Not at all', '50 Strongly', '100 Extremely'],
    require_movement: true,
    on_finish: function (data) {
        data.task = 'emo_abs_risk_gain_slider'
    }
};

var emo_abs_risk_gain = {
    timeline: [emo_abs_risk_gain_choice, emo_abs_risk_gain_slider]
};


var emo_abs_risk_loss_choice = {
    type: jsPsychSurveyMultiChoice,
    questions: [
        {
            prompt: function () {
                return `
            <div style = "text-align: left; width: 864px">
            <p>Imagine that you will <b>lose</b> £${amount} with ${Math.ceil(p_hat_loss[rand_delay_idx] * 100)}% chance.</p>
            <p>If the chance of the event were ${Math.ceil(p_hat_loss[rand_delay_idx] * 100)}%, would the anticipation be psychologically 
            pleasurable or displeasurable? In other words, how would you feel before the chance is resolved?</p>
            </div>
            `;
            },
            options: ['Like the feeling of waiting', 'Dislike the feeling of waiting'],
            name: "emo_abs_risk_loss_yesno",
            required: true
        }
    ],
    on_finish: function (data) {
        data.task = 'emo_abs_risk_loss_choice';
        const answer = data.response.emo_abs_risk_loss_yesno;
        data.emo_abs_sign = answer === 'Like the feeling of waiting' ? 1 : -1;
    }
};

var emo_abs_risk_loss_slider = {
    type: jsPsychHtmlSliderResponse,
    stimulus: function () {
                return `
    <div style = "text-align: left; width: 864px">
    <p>Imagine that you will <b>lose</b> £${amount} with ${Math.ceil(p_hat_loss[rand_delay_idx] * 100)}% chance.</p>
    <p>How strongly would anticipating this event affect your feelings before the chance is resolved?</p>
    </div>
    `;
            },
    labels: ['0 Not at all', '50 Strongly', '100 Extremely'],
    require_movement: true,
    on_finish: function (data) {
        data.task = 'emo_abs_risk_loss_slider'
    }
};

var emo_abs_risk_loss = {
    timeline: [emo_abs_risk_loss_choice, emo_abs_risk_loss_slider]
};

var emo_rel_delay_choice = {
    type: jsPsychSurveyMultiChoice,
    questions: [
        {
            prompt: `
            <div style = "text-align: left; width: 864px">
            <p>Imagine the following two events:</p>
            <ul>
                <li>You will gain £${amount} in ${delay_levels[rand_delay_idx]} months.</li>
                <li>You will lose £${amount}  in ${delay_levels[rand_delay_idx]} months. </li>
            </ul>
            <p>Thinking about how you would feel <b>during the waiting</b>, rather than when the outcome 
            actually occurs, which situation would evoke stronger feelings?</p>
            </div>
            `,
            options: [`Waiting to gain £${amount}`, `Waiting to lose £${amount}`, 'Both situations would evoke equally strong feelings'],
            name: "emo_rel_delay_abc",
            required: true
        }
    ],
    on_finish: function (data) {
        data.task = "emo_rel_delay_choice";
        const answer = data.response.emo_rel_delay_abc;

        switch (answer) {
            case `Waiting to gain £${amount}`:
                emo_rel_delay_stronger = 'gain';
                break;
            case `Waiting to lose £${amount}`:
                emo_rel_delay_stronger = 'lose';
                break
            case 'Both situations would evoke equally strong feelings':
                emo_rel_delay_stronger = 'null';
        }
    }
};

var emo_rel_delay_rating = {
    type: jsPsychSurveyHtmlForm,
    // Build this text when the trial runs, after the preceding choice is recorded.
    preamble: function () {
        return `
        <div style = "text-align: left; width: 864px">
        <p>You indicated that waiting to ${emo_rel_delay_stronger} £${amount} would evoke stronger feelings.
        Compared with the other situation, approximately how many times as intense would these feelings be? (1 = Equally strong)</p>
        </div>
        `;
    },
    html: `
        <div style="display: flex; justify-content: center; align-items: center; gap: 5px;">
            <input
                type="text"
                id="rel_delay"
                name="rel_delay"
                inputmode="decimal"
                required
                pattern="^[1-9][0-9]*([.][0-9]+)?$"
                title="Please enter a valid ratio."
                style="width: 120px; font-size: 18px; padding: 5px;"
            >
        </div>
    `,

    button_label: 'Continue',
    on_finish: function (data) {
        data.emo_ratio = data.response.rel_delay;
        data.task = 'emo_rel_delay_ratio';
    }
};

var emo_rel_delay = {
    timeline: [emo_rel_delay_choice, {
        timeline: [emo_rel_delay_rating],
        conditional_function: function () {
            return emo_rel_delay_stronger !== 'null';
        }
    }]
};

var emo_rel_risk_choice = {
    type: jsPsychSurveyMultiChoice,
    questions: [
        {
            prompt: function () {
                return `
            <div style = "text-align: left; width: 864px">
            <p>Imagine the following two events:</p>
            <ul>
                <li>You will gain £${amount} with ${Math.ceil(p_hat_gain[rand_delay_idx] * 100)}% chance.</li>
                <li>You will lose £${amount} with ${Math.ceil(p_hat_loss[rand_delay_idx] * 100)}% chance.</li>
            </ul>
            <p>Thinking about how you would feel <b>when facing the uncertainty</b>, rather than when the outcome 
            actually occurs, which situation would evoke stronger feelings?</p>
            </div>
            `;
            },
            options: [`The uncertainty of gaining £${amount}`, `The uncertainty of losing £${amount}`, 'Both situations would evoke equally strong feelings'],
            name: "emo_rel_risk_abc",
            required: true
        }
    ],
    on_finish: function (data) {
        data.task = "emo_rel_risk_choice";
        const answer = data.response.emo_rel_risk_abc;

        switch (answer) {
            case `The uncertainty of gaining £${amount}`:
                emo_rel_risk_stronger = 'gaining';
                break;
            case `The uncertainty of losing £${amount}`:
                emo_rel_risk_stronger = 'losing';
                break
            case 'Both situations would evoke equally strong feelings':
                emo_rel_risk_stronger = 'null';
        }
    }
};

var emo_rel_risk_rating = {
    type: jsPsychSurveyHtmlForm,
    // Build this text when the trial runs, after the preceding choice is recorded.
    preamble: function () {
        return `
        <div style = "text-align: left; width: 864px">
        <p>You indicated that the uncertainty of ${emo_rel_risk_stronger} £${amount} would evoke stronger feelings.
        Compared with the other situation, approximately how many times as intense would these feelings be? (1 = Equally strong)</p>
        </div>
        `;
    },
    html: `
        <div style="display: flex; justify-content: center; align-items: center; gap: 5px;">
            <input
                type="text"
                id="rel_risk"
                name="rel_risk"
                inputmode="decimal"
                required
                pattern="^[1-9][0-9]*([.][0-9]+)?$"
                title="Please enter a valid ratio."
                style="width: 120px; font-size: 18px; padding: 5px;"
            >
        </div>
    `,

    button_label: 'Continue',
    on_finish: function (data) {
        data.emo_ratio = data.response.rel_risk;
        data.task = 'emo_rel_risk_ratio';
    }
};

var emo_rel_risk = {
    timeline: [emo_rel_risk_choice, {
        timeline: [emo_rel_risk_rating],
        conditional_function: function () {
            return emo_rel_risk_stronger !== 'null';
        }
    }]
};


// Whole task
let timeline = [elicitation_process,
    instruction_emo, emo_abs_delay_gain, emo_abs_delay_loss,
    emo_abs_risk_gain, emo_abs_risk_loss,
    emo_rel_delay, emo_rel_risk];

// Keep finish last: it uploads the completed CSV and closes the session.
jsPsych.run(localPreview ? timeline : [pavlovia_init, ...timeline, pavlovia_finish]);

// jsPsych.run([instruction_emo, emo_abs_delay_gain, emo_abs_delay_loss, emo_abs_risk_gain, emo_abs_risk_loss, emo_rel_delay, emo_rel_risk])
