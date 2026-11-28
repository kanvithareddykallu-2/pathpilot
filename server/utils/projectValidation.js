import { cleanTags } from './sanitize.js';

export const PROJECT_TYPES = ['individual', 'team'];

const str = (v) => (typeof v === 'string' ? v.trim() : '');

export function cleanProject(body = {}, { submit = false } = {}) {
  const errors = {};

  const title = str(body.title).replace(/\s+/g, ' ');
  const description = str(body.description);
  const problemStatement = str(body.problemStatement);
  const domain = str(body.domain).replace(/\s+/g, ' ');
  const expectedOutcomes = str(body.expectedOutcomes);
  const projectType = body.projectType ?? 'individual';

  const teamSize =
    projectType === 'individual' ? 1 : Number(body.teamSize);

  const projectDurationWeeks = Number(body.projectDurationWeeks);

  if (title.length < 3) {
    errors.title = 'Enter a project title of at least 3 characters.';
  } else if (title.length > 120) {
    errors.title = 'Title can be up to 120 characters.';
  }

  if (description.length > 3000) {
    errors.description = 'Description can be up to 3000 characters.';
  }

  if (problemStatement.length > 2000) {
    errors.problemStatement = 'Problem statement can be up to 2000 characters.';
  }

  if (expectedOutcomes.length > 2000) {
    errors.expectedOutcomes = 'Expected outcomes can be up to 2000 characters.';
  }

  if (domain.length > 50) {
    errors.domain = 'Domain can be up to 50 characters.';
  }

  if (!PROJECT_TYPES.includes(projectType)) {
    errors.projectType = 'Choose individual or team.';
  }

  if (submit) {
    if (
      !Number.isInteger(teamSize) ||
      teamSize < (projectType === 'team' ? 2 : 1) ||
      teamSize > 5
    ) {
      errors.teamSize = 'Individual projects require 1 student. Team projects require 2 to 5 students.';
    }

    if (
      !Number.isInteger(projectDurationWeeks) ||
      projectDurationWeeks < 2 ||
      projectDurationWeeks > 24
    ) {
      errors.projectDurationWeeks =
        'Project duration must be between 2 and 24 weeks.';
    }
  }

  const tech = cleanTags(
    body.preferredTechnologies ?? [],
    'Preferred technologies'
  );

  if (tech.error) {
    errors.preferredTechnologies = tech.error;
  }

  if (submit) {
    if (!errors.description && description.length < 30) {
      errors.description = 'Describe the project in at least 30 characters.';
    }

    if (!errors.problemStatement && problemStatement.length < 20) {
      errors.problemStatement = 'Explain the problem in at least 20 characters.';
    }

    if (!errors.domain && !domain) {
      errors.domain = 'Choose or enter a project domain.';
    }

    if (!errors.preferredTechnologies && tech.value.length < 1) {
      errors.preferredTechnologies = 'Add at least one preferred technology.';
    }

    if (!errors.expectedOutcomes && expectedOutcomes.length < 20) {
      errors.expectedOutcomes = 'Describe the expected outcomes in at least 20 characters.';
    }
  }

  if (Object.keys(errors).length) {
    return { errors };
  }

  return {
    value: {
      title,
      description,
      problemStatement,
      domain,
      preferredTechnologies: tech.value,
      expectedOutcomes,
      projectType,
      teamSize,
      projectDurationWeeks,
    },
  };
}
