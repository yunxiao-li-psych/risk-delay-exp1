// Local previews download a CSV. Hosted runs use Pavlovia sessions and saving.
const localPreview = window.location.protocol === 'file:'
    || ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
let pavloviaFailed = false;
let consentGiven = false;

const jsPsych = initJsPsych({
    on_finish: function () {
        if (pavloviaFailed) return;
        if (!consentGiven) {
            jsPsych.getDisplayElement().innerHTML =
                '<p>Thank you for your time.</p><p>You may now close this window.</p>';
            return;
        }
        if (localPreview) {
            jsPsych.data.get().localSave('csv', `risk_delay_${participantId}_piloting.csv`);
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
        + '<p>Please contact Yun-Xiao Li (yun-xiao.li@warwick.ac.uk) before closing this window.</p>'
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


const information_sheet = {
    type: jsPsychSurveyMultiChoice,
    preamble: `
    <div style="text-align: left; width: 864px">
    <p><b>Study title</b>: Exchanging Risk and Delay in Gains and Losses</p>
    <p><b>Investigators</b>: Yun-Xiao Li (yun-xiao.li@warwick.ac.uk)</p>
    
    <p>Welcome and thank you for your interest in this research study!
    The project aims to investigate how people exchange risk and delay in gains and losses, and how people emotionally respond to risk and delay in gains and losses.
    The experiment is going to take about 15 minutes.</p>

    <p>The research is funded by Economic and Social Research Council (ESRC).</p>

    <p>Your participation is completely voluntary. You can withdraw at any time, and for any reason, simply by closing your browser.</p>

    <p>No identifiable data will be collected from you as part of this study.
    This means that once your responses have been submitted to the research team, it will not be possible to withdraw this data as your individual responses cannot be identified.</p>

    <p>Data will be securely stored on University of Warwick computers and will be processed only for the purpose of scientific analysis.
    Access to the data will be restricted to the investigators listed above.
    Summaries may be presented at conferences and included in scientific publications.
    Data will be reviewed on completion of the research, in line with the University of Warwick data retention policy.</p>

    <p>Please refer to the University of Warwick Research Privacy Notice
    which is available here: https://warwick.ac.uk/services/idc/dataprotection/privacynotices/researchprivacynotice
    or by contacting the Information and Data Compliance Team at infocompliance@warwick.ac.uk. </p>

    <p>This study has been reviewed and given favourable opinion by the University of Warwick’s Humanities and Social Sciences Research Ethics Committee (HSSREC).
    If you require further information, please contact Yun-Xiao Li (yun-xiao.li@warwick.ac.uk).</p>

    <p>Who should I contact if I wish to make a complaint?<br>
    Any complaint should be addressed to the person below, who is a senior University of Warwick official entirely independent of this study:<br>
    Head of Research Governance<br>
    Research & Impact Services<br>
    University House<br>
    University of Warwick<br>
    Coventry<br>
    CV4 8UW<br>
    Email: researchgovernance@warwick.ac.uk<br>
    Tel: 02476 575733
    </p>

    <p>If you wish to raise a complaint on how we have handled your personal data, you can contact our Data Protection Officer who will investigate the matter: DPO@warwick.ac.uk.</p>
    <p>If you are not satisfied with our response or believe we are processing your personal data in a way that is not lawful you can complain to the Information Commissioner’s Office (ICO).</p>
    <p>Thank you for taking the time to read this concise Participant Information Leaflet.</p>

    </div>
    `,
    questions: [{
        prompt: 'I have read the above and',
        options: [
            'I consent to take part in this study',
            'I do not wish to participate'
        ],
        name: 'consent',
        required: true
    }],
    button_label: 'Continue',
    on_finish: function (data) {
        consentGiven = data.response.consent === 'I consent to take part in this study';
        data.task = 'consent';
        data.consent_given = consentGiven;
    }
}


const demographics = {
    type: jsPsychSurveyHtmlForm,
    preamble: `
        <h2>About you</h2>
        <p>These questions help us describe who took part in the study.</p>
        <p>Both questions are optional. You can leave either unanswered or choose
        “Prefer not to say” and still take part.</p>
    `,
    html: `
        <div class="demographic-questions">
            <fieldset>
                <legend>How do you describe your gender? (Optional)</legend>
                <label><input type="radio" name="gender" value="woman"> Woman</label>
                <label><input type="radio" name="gender" value="man"> Man</label>
                <label><input type="radio" name="gender" value="non_binary"> Non-binary</label>
                <label><input type="radio" name="gender" value="self_described"> I prefer to self-describe</label>
                <label for="gender-description">Your description (optional)</label>
                <input type="text" id="gender-description" name="gender_description"
                    maxlength="100" autocomplete="off" disabled>
                <label><input type="radio" name="gender" value="prefer_not_to_say"> Prefer not to say</label>
            </fieldset>
            <fieldset>
                <legend>What is your age in years? (Optional)</legend>
                <label for="demographic-age">Age in completed years</label>
                <input type="number" id="demographic-age" name="age" min="0" step="1"
                    inputmode="numeric" autocomplete="off">
                <label><input type="checkbox" id="age-withheld" name="age_withheld"
                    value="yes"> Prefer not to say</label>
            </fieldset>
        </div>
    `,
    button_label: 'Continue',
    on_load: function () {
        const display = jsPsych.getDisplayElement();
        const description = display.querySelector('#gender-description');
        display.querySelectorAll('input[name="gender"]').forEach(function (option) {
            option.addEventListener('change', function () {
                description.disabled = option.value !== 'self_described';
                // Do not retain text after someone changes to another option.
                if (description.disabled) description.value = '';
            });
        });
        const age = display.querySelector('#demographic-age');
        const withheld = display.querySelector('#age-withheld');
        withheld.addEventListener('change', function () {
            age.disabled = withheld.checked;
            if (withheld.checked) age.value = '';
        });
    },
    on_finish: function (data) {
        const response = data.response;
        data.task = 'demographics';
        data.gender = response.gender || null;
        data.gender_description = response.gender === 'self_described'
            ? (response.gender_description || '').trim() || null : null;
        data.age_withheld = response.age_withheld === 'yes';
        // Blank or withheld ages remain missing, rather than being converted to zero.
        data.age = data.age_withheld || !response.age ? null : Number(response.age);
    }
};

const instruction_gain = {
    type: jsPsychHtmlButtonResponse,
    stimulus: `
        <div style="text-align: left; width: 864px">
        <p>In this session, you will choose between a chance of receiving £100 now (and £0 otherwise)
        and receiving £100 for certain after a delay of several months.</p>
        <p>For example, you might see these two options.</p>
        <ul>
            <li><b>Receive £100 with a 50% chance now.</b> This means you have a 50% chance of receiving £100 now and a 50% chance of receiving £0.</li>
            <li><b>Receive £100 for certain in 6 months.</b> This means you would definitely receive £100 in 6 months.
        </ul>
        <p>The chance of receiving £100 now and the length of the delay may vary from one choice to the next.</p>
        <p>For each choice, click the option you prefer. You can change your selection before clicking Continue.</p>
        <p>Click Continue when you are ready to begin.</p>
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

        const riskyOption = `Receive £${amount} with ${Math.ceil(probability * 100)}% chance now`;
        const delayedOption = `Receive £${amount} for certain in ${delay_months} months`;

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
        const largerOption = `Receive £${amount * 2} for certain in 6 months`;
        const smallerOption = `Receive £${amount} for certain in 6 months`;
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
            { delay: 12 },
            { delay: 24 },
            { delay: 48 }
        ]
    }]
};

const instruction_loss = {
    type: jsPsychHtmlButtonResponse,
    stimulus: `
        <div style="text-align: left; width: 864px">
            <p>In this session, you will choose between a chance of losing £100 now (and £0 otherwise)
            and losing £100 for certain after a delay of several months.</p>
            <p>For example, you might see these two options.</p>
            <ul>
                <li><b>Lose £100 with a 50% chance now.</b> This means you have a 50% chance of losing £100 now and a 50% chance of losing £0.</li>
                <li><b>Lose £100 for certain in 6 months.</b> This means you would definitely lose £100 in 6 months.</li>
            </ul>
            <p>The chance of losing £100 now and the length of the delay may vary from one choice to the next.</p>
            <p>For each choice, click the option you prefer. You can change your selection before clicking Continue.</p>
            <p>Click Continue when you are ready to begin.</p>
        </div>
    `,
    choices: ['Continue']
};

const choice_loss = {
    type: jsPsychHtmlButtonResponse,
    stimulus: function () {
        delay_months = jsPsych.evaluateTimelineVariable('delay');
        probability = (lowerBound + upperBound) / 2;

        const riskyOption = `Lose £${amount} with ${Math.ceil(probability * 100)}% chance now`;
        const delayedOption = `Lose £${amount} for certain in ${delay_months} months`;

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

        // Risky preferred: try a HIGHER probability next time.
        // Delayed preferred: try a LOWER probability next time.
        if (choseRisky) {
            lowerBound = probability;
        } else {
            upperBound = probability;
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
        const largerOption = `Lose £${amount * 2} for certain in 12 months`;
        const smallerOption = `Lose £${amount} for certain in 12 months`;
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
            { delay: 12 },
            { delay: 24 },
            { delay: 48 }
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
    <p>In this session, you will read several short scenarios involving risk or delay.
    As you read each one, imagine yourself in that situation and pay attention to how you feel right now as you think about it.</p>
    <p>For each scenario, you will rate the strength of your <b>positive feelings</b> and <b>negative feelings</b> separately.
    Each scale runs from <b>0 (none at all)</b> to <b>100 (extremely strong)</b>.</p>
    <p>You may feel both kinds of feelings, just one, or neither. Give each rating based on what you feel.
    If a type of feeling is absent, select 0 for that scale.</p>
    <p> Click Continue when you are ready to begin.</p>
    </div>
    `,
    choices: ['Continue']
};


var emo_gain_risk = {
    type: jsPsychSurveySlider,
    preamble: `<span class="emo-text">Imagine the following situation. There is a <b>50% chance you will receive £100 now</b> (otherwise nothing). You are about to find out the result.</span>`,
    questions: [
        {
            prompt: `<span class="emo-text">As you think about this situation right now, how strong are any <b>positive feelings</b> you have?</span>`,
            name: "gain_risk_pos",
            ticks: ["0 no positive feelings", "100 extremely strong positive feelings"],
            min: 0,
            max: 100,
            step: 1,
            slider_start: 0,
            required: true
        },
        {
            prompt: `<span class="emo-text">As you think about this situation right now, how strong are any <b>negative feelings</b> you have?</span>`,
            name: "gain_risk_neg",
            ticks: ["0 no negative feelings", "100 extremely strong negative feelings"],
            min: 0,
            max: 100,
            step: 1,
            slider_start: 0,
            required: true
        },
    ],
    on_finish: function (data) {
        data.task = 'emo_gain_risk'
    }
};


var emo_loss_risk = {
    type: jsPsychSurveySlider,
    preamble: `<span class="emo-text">Imagine the following situation. There is a <b>50% chance you will lose £100 now</b> (otherwise nothing). You are about to find out the result.</span>`,
    questions: [
        {
            prompt: `<span class="emo-text">As you think about this situation right now, how strong are any <b>positive feelings</b> you have?</span>`,
            name: "loss_risk_pos",
            ticks: ["0 no positive feelings", "100 extremely strong positive feelings"],
            min: 0,
            max: 100,
            step: 1,
            slider_start: 0,
            required: true
        },
        {
            prompt: `<span class="emo-text">As you think about this situation right now, how strong are any <b>negative feelings</b> you have?</span>`,
            name: "loss_risk_neg",
            ticks: ["0 no negative feelings", "100 extremely strong negative feelings"],
            min: 0,
            max: 100,
            step: 1,
            slider_start: 0,
            required: true
        },
    ],
    on_finish: function (data) {
        data.task = 'emo_loss_risk'
    }
};


var emo_risk = {
    timeline: jsPsych.randomization.shuffle([emo_gain_risk, emo_loss_risk])
};


var emo_gain_delay = {
    type: jsPsychSurveySlider,
    preamble: `<span class="emo-text">Imagine the following situation. You will <b>receive £100 for certain in six months</b>.</span>`,
    questions: [
        {
            prompt: `<span class="emo-text">As you think about this situation right now, how strong are any <b>positive feelings</b> you have?</span>`,
            name: "gain_delay_pos",
            ticks: ["0 no positive feelings", "100 extremely strong positive feelings"],
            min: 0,
            max: 100,
            step: 1,
            slider_start: 0,
            required: true
        },
        {
            prompt: `<span class="emo-text">As you think about this situation right now, how strong are any <b>negative feelings</b> you have?</span>`,
            name: "gain_delay_neg",
            ticks: ["0 no negative feelings", "100 extremely strong negative feelings"],
            min: 0,
            max: 100,
            step: 1,
            slider_start: 0,
            required: true
        },
    ],
    on_finish: function (data) {
        data.task = 'emo_gain_delay'
    }
};


var emo_loss_delay = {
    type: jsPsychSurveySlider,
    preamble: `<span class="emo-text">Imagine the following situation. You will <b>receive £100 for certain in six months</b>.</span>`,
    questions: [
        {
            prompt: `<span class="emo-text">As you think about this situation right now, how strong are any <b>positive feelings</b> you have?</span>`,
            name: "gain_delay_pos",
            ticks: ["0 no positive feelings", "100 extremely strong positive feelings"],
            min: 0,
            max: 100,
            step: 1,
            slider_start: 0,
            required: true
        },
        {
            prompt: `<span class="emo-text">As you think about this situation right now, how strong are any <b>negative feelings</b> you have?</span>`,
            name: "gain_delay_neg",
            ticks: ["0 no negative feelings", "100 extremely strong negative feelings"],
            min: 0,
            max: 100,
            step: 1,
            slider_start: 0,
            required: true
        },
    ],
    on_finish: function (data) {
        data.task = 'emo_loss_delay'
    }
};


var emo_delay = {
    timeline: jsPsych.randomization.shuffle([emo_gain_delay, emo_loss_delay])
};



// var emo_abs_delay_loss_choice = {
//     type: jsPsychSurveyMultiChoice,
//     questions: [
//         {
//             prompt: `
//             <div style = "text-align: left; width: 864px">
//             <p>Imagine <b>losing</b> £${amount}.</p>
//             <p>If this event were ${delay_levels[rand_delay_idx]} months away, would the anticipation be psychologically 
//             pleasurable or displeasurable? In other words, how would you feel while waiting for it?</p>
//             </div>
//             `,
//             options: ['Like the feeling of waiting', 'Dislike the feeling of waiting'],
//             name: "emo_abs_delay_loss_yesno",
//             required: true
//         }
//     ],
//     on_finish: function (data) {
//         data.task = 'emo_abs_delay_loss_choice';
//         const answer = data.response.emo_abs_delay_loss_yesno;
//         data.emo_abs_sign = answer === 'Like the feeling of waiting' ? 1 : -1;
//     }
// };

// var emo_abs_delay_loss_slider = {
//     type: jsPsychHtmlSliderResponse,
//     stimulus: `
//     <div style = "text-align: left; width: 864px">
//     <p>Imagine <b>losing</b> £${amount}.</p>
//     <p>If this event were ${delay_levels[rand_delay_idx]} months away, how strongly would anticipating this event affect your feelings while waiting for the event?</p>
//     </div>
//     `,
//     labels: ['0 Not at all', '50 Moderately', '100 Extremely'],
//     slider_start: 0,
//     require_movement: true,
//     on_finish: function (data) {
//         data.task = 'emo_abs_delay_loss_slider'
//     }
// };

// var emo_abs_delay_loss = {
//     timeline: [emo_abs_delay_loss_choice, emo_abs_delay_loss_slider]
// };


// var emo_abs_risk_gain_choice = {
//     type: jsPsychSurveyMultiChoice,
//     questions: [
//         {
//             prompt: function () {
//                 return `
//             <div style = "text-align: left; width: 864px">
//             <p>Imagine <b>receiving</b> £${amount}.</p>
//             <p>If the chance of the event were ${Math.ceil(p_hat_gain[rand_delay_idx] * 100)}%, would the anticipation be psychologically 
//             pleasurable or displeasurable? In other words, how would you feel before the chance is resolved?</p>
//             </div>
//             `;
//             },
//             options: ['Like the feeling of waiting', 'Dislike the feeling of waiting'],
//             name: "emo_abs_risk_gain_yesno",
//             required: true
//         }
//     ],
//     on_finish: function (data) {
//         data.task = 'emo_abs_risk_gain_choice';
//         const answer = data.response.emo_abs_risk_gain_yesno;
//         data.emo_abs_sign = answer === 'Like the feeling of waiting' ? 1 : -1;
//     }
// };

// var emo_abs_risk_gain_slider = {
//     type: jsPsychHtmlSliderResponse,
//     stimulus: function () {
//         return `
//     <div style = "text-align: left; width: 864px">
//     <p>Imagine <b>receiving</b> £${amount}.</p>
//     <p>If the chance of the event were ${Math.ceil(p_hat_gain[rand_delay_idx] * 100)}%, how strongly would anticipating this event affect your feelings before the chance is resolved?</p>
//     </div>
//     `;
//     },
//     labels: ['0 Not at all', '50 Moderately', '100 Extremely'],
//     require_movement: true,
//     slider_start: 0,
//     on_finish: function (data) {
//         data.task = 'emo_abs_risk_gain_slider'
//     }
// };

// var emo_abs_risk_gain = {
//     timeline: [emo_abs_risk_gain_choice, emo_abs_risk_gain_slider]
// };


// var emo_abs_risk_loss_choice = {
//     type: jsPsychSurveyMultiChoice,
//     questions: [
//         {
//             prompt: function () {
//                 return `
//             <div style = "text-align: left; width: 864px">
//             <p>Imagine <b>losing</b> £${amount}.</p>
//             <p>If the chance of the event were ${Math.ceil(p_hat_loss[rand_delay_idx] * 100)}%, would the anticipation be psychologically 
//             pleasurable or displeasurable? In other words, how would you feel before the chance is resolved?</p>
//             </div>
//             `;
//             },
//             options: ['Like the feeling of waiting', 'Dislike the feeling of waiting'],
//             name: "emo_abs_risk_loss_yesno",
//             required: true
//         }
//     ],
//     on_finish: function (data) {
//         data.task = 'emo_abs_risk_loss_choice';
//         const answer = data.response.emo_abs_risk_loss_yesno;
//         data.emo_abs_sign = answer === 'Like the feeling of waiting' ? 1 : -1;
//     }
// };

// var emo_abs_risk_loss_slider = {
//     type: jsPsychHtmlSliderResponse,
//     stimulus: function () {
//         return `
//     <div style = "text-align: left; width: 864px">
//     <p>Imagine <b>losing</b> £${amount}.</p>
//     <p>If the chance of the event were ${Math.ceil(p_hat_loss[rand_delay_idx] * 100)}%, how strongly would anticipating this event affect your feelings before the chance is resolved?</p>
//     </div>
//     `;
//     },
//     labels: ['0 Not at all', '50 Moderately', '100 Extremely'],
//     slider_start: 0,
//     require_movement: true,
//     on_finish: function (data) {
//         data.task = 'emo_abs_risk_loss_slider'
//     }
// };

// var emo_abs_risk_loss = {
//     timeline: [emo_abs_risk_loss_choice, emo_abs_risk_loss_slider]
// };

// var emo_rel_delay_choice = {
//     type: jsPsychSurveyMultiChoice,
//     questions: [
//         {
//             prompt: `
//             <div style = "text-align: left; width: 864px">
//             <p>Imagine the following two events:</p>
//             <ul>
//                 <li>You will receive £${amount} in ${delay_levels[rand_delay_idx]} months.</li>
//                 <li>You will lose £${amount}  in ${delay_levels[rand_delay_idx]} months. </li>
//             </ul>
//             <p>Thinking about how you would feel <b>during the waiting</b>, rather than when the outcome 
//             actually occurs, which situation would evoke stronger feelings?</p>
//             </div>
//             `,
//             options: [`Waiting to gain £${amount}`, `Waiting to lose £${amount}`, 'Both situations would evoke equally strong feelings'],
//             name: "emo_rel_delay_abc",
//             required: true
//         }
//     ],
//     on_finish: function (data) {
//         data.task = "emo_rel_delay_choice";
//         const answer = data.response.emo_rel_delay_abc;

//         switch (answer) {
//             case `Waiting to gain £${amount}`:
//                 emo_rel_delay_stronger = 'gain';
//                 break;
//             case `Waiting to lose £${amount}`:
//                 emo_rel_delay_stronger = 'lose';
//                 break
//             case 'Both situations would evoke equally strong feelings':
//                 emo_rel_delay_stronger = 'null';
//         }
//     }
// };

// var emo_rel_delay_rating = {
//     type: jsPsychSurveyHtmlForm,
//     // Build this text when the trial runs, after the preceding choice is recorded.
//     preamble: function () {
//         return `
//         <div style = "text-align: left; width: 864px">
//         <p>You indicated that waiting to ${emo_rel_delay_stronger} £${amount} would evoke stronger feelings.
//         Compared with the other situation, approximately how many times as intense would these feelings be? (1 = Equally strong)</p>
//         </div>
//         `;
//     },
//     html: `
//         <div style="display: flex; justify-content: center; align-items: center; gap: 5px;">
//             <input
//                 type="text"
//                 id="rel_delay"
//                 name="rel_delay"
//                 inputmode="decimal"
//                 required
//                 pattern="^[1-9][0-9]*([.][0-9]+)?$"
//                 title="Please enter a valid ratio."
//                 style="width: 120px; font-size: 18px; padding: 5px;"
//             >
//         </div>
//     `,

//     button_label: 'Continue',
//     on_finish: function (data) {
//         data.emo_ratio = data.response.rel_delay;
//         data.task = 'emo_rel_delay_ratio';
//     }
// };

// var emo_rel_delay = {
//     timeline: [emo_rel_delay_choice, {
//         timeline: [emo_rel_delay_rating],
//         conditional_function: function () {
//             return emo_rel_delay_stronger !== 'null';
//         }
//     }]
// };

// var emo_rel_risk_choice = {
//     type: jsPsychSurveyMultiChoice,
//     questions: [
//         {
//             prompt: function () {
//                 return `
//             <div style = "text-align: left; width: 864px">
//             <p>Imagine the following two events:</p>
//             <ul>
//                 <li>You will receive £${amount} with ${Math.ceil(p_hat_gain[rand_delay_idx] * 100)}% chance.</li>
//                 <li>You will lose £${amount} with ${Math.ceil(p_hat_loss[rand_delay_idx] * 100)}% chance.</li>
//             </ul>
//             <p>Thinking about how you would feel <b>when facing the uncertainty</b>, rather than when the outcome 
//             actually occurs, which situation would evoke stronger feelings?</p>
//             </div>
//             `;
//             },
//             options: [`The uncertainty of gaining £${amount}`, `The uncertainty of losing £${amount}`, 'Both situations would evoke equally strong feelings'],
//             name: "emo_rel_risk_abc",
//             required: true
//         }
//     ],
//     on_finish: function (data) {
//         data.task = "emo_rel_risk_choice";
//         const answer = data.response.emo_rel_risk_abc;

//         switch (answer) {
//             case `The uncertainty of gaining £${amount}`:
//                 emo_rel_risk_stronger = 'gaining';
//                 break;
//             case `The uncertainty of losing £${amount}`:
//                 emo_rel_risk_stronger = 'losing';
//                 break
//             case 'Both situations would evoke equally strong feelings':
//                 emo_rel_risk_stronger = 'null';
//         }
//     }
// };

// var emo_rel_risk_rating = {
//     type: jsPsychSurveyHtmlForm,
//     // Build this text when the trial runs, after the preceding choice is recorded.
//     preamble: function () {
//         return `
//         <div style = "text-align: left; width: 864px">
//         <p>You indicated that the uncertainty of ${emo_rel_risk_stronger} £${amount} would evoke stronger feelings.
//         Compared with the other situation, approximately how many times as intense would these feelings be? (1 = Equally strong)</p>
//         </div>
//         `;
//     },
//     html: `
//         <div style="display: flex; justify-content: center; align-items: center; gap: 5px;">
//             <input
//                 type="text"
//                 id="rel_risk"
//                 name="rel_risk"
//                 inputmode="decimal"
//                 required
//                 pattern="^[1-9][0-9]*([.][0-9]+)?$"
//                 title="Please enter a valid ratio."
//                 style="width: 120px; font-size: 18px; padding: 5px;"
//             >
//         </div>
//     `,

//     button_label: 'Continue',
//     on_finish: function (data) {
//         data.emo_ratio = data.response.rel_risk;
//         data.task = 'emo_rel_risk_ratio';
//     }
// };

// var emo_rel_risk = {
//     timeline: [emo_rel_risk_choice, {
//         timeline: [emo_rel_risk_rating],
//         conditional_function: function () {
//             return emo_rel_risk_stronger !== 'null';
//         }
//     }]
// };


// Whole task
let timeline = [demographics, elicitation_process,
    instruction_emo, emo_risk, emo_delay];

// Ask for consent before opening a Pavlovia session. Declining skips the whole
// study and reaches the thank-you page without uploading or downloading data.
const consented_study = {
    // Keep finish last: it uploads the completed CSV and closes the session.
    timeline: localPreview ? timeline : [pavlovia_init, ...timeline, pavlovia_finish],
    conditional_function: function () {
        return consentGiven;
    }
};

jsPsych.run([information_sheet, consented_study]);
