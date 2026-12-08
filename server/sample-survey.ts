// Survey definition in SurveyJS JSON schema.
// Design surveys visually at https://surveyjs.io/create-free-survey and paste the JSON here.
export const surveyJson = {
  title: "Customer Feedback Survey",
  description: "Help us improve — this takes about 2 minutes.",
  logoPosition: "right",
  showProgressBar: true,
  progressBarLocation: "top",
  progressBarType: "pages",
  completedHtml: "<h3>Thank you for your feedback!</h3>",
  pages: [
    {
      name: "about",
      title: "About you",
      elements: [
        {
          type: "text",
          name: "name",
          title: "Your name",
          isRequired: true,
        },
        {
          type: "text",
          name: "email",
          title: "Email address",
          inputType: "email",
          isRequired: true,
          validators: [{ type: "email" }],
        },
        {
          type: "dropdown",
          name: "role",
          title: "Which best describes you?",
          choices: ["Developer", "Designer", "Product Manager", "Student"],
          showOtherItem: true,
        },
      ],
    },
    {
      name: "experience",
      title: "Your experience",
      elements: [
        {
          type: "rating",
          name: "nps",
          title: "How likely are you to recommend us to a friend?",
          rateMin: 0,
          rateMax: 10,
          minRateDescription: "Not likely",
          maxRateDescription: "Very likely",
          isRequired: true,
        },
        {
          type: "comment",
          name: "disappointed",
          title: "We're sorry to hear that. What went wrong?",
          visibleIf: "{nps} <= 6",
        },
        {
          type: "comment",
          name: "promoter",
          title: "Great! What do you like most?",
          visibleIf: "{nps} >= 9",
        },
        {
          type: "checkbox",
          name: "features",
          title: "Which features do you use?",
          choices: ["Dashboard", "Reports", "Integrations", "Mobile app", "API"],
          showSelectAllItem: true,
          colCount: 2,
        },
        {
          type: "matrix",
          name: "quality",
          title: "Rate the following aspects",
          columns: [
            { value: 1, text: "Poor" },
            { value: 2, text: "Fair" },
            { value: 3, text: "Good" },
            { value: 4, text: "Excellent" },
          ],
          rows: [
            { value: "performance", text: "Performance" },
            { value: "usability", text: "Ease of use" },
            { value: "support", text: "Customer support" },
          ],
        },
      ],
    },
    {
      name: "final",
      title: "Final thoughts",
      elements: [
        {
          type: "boolean",
          name: "contactMe",
          title: "May we contact you about your feedback?",
        },
        {
          type: "radiogroup",
          name: "contactMethod",
          title: "Preferred contact method",
          visibleIf: "{contactMe} = true",
          isRequired: true,
          choices: ["Email", "Phone"],
        },
        {
          type: "text",
          name: "phone",
          title: "Phone number",
          inputType: "tel",
          visibleIf: "{contactMethod} = 'Phone'",
          isRequired: true,
        },
        {
          type: "comment",
          name: "suggestions",
          title: "Any other suggestions?",
          maxLength: 500,
        },
      ],
    },
  ],
};
