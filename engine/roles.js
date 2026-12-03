// roles.js — common job titles, grouped by family (engine data, no page code).
//
// The form uses these as type-ahead suggestions for the Role field; users can
// still type any role. The family isn't used by the plan yet: it's here so the
// plan (or Prept) could later tailor practice tasks by kind of role (see
// SPEC.md section 7). Edit or extend the lists freely.

const ROLE_SUGGESTIONS = [
  {
    family: "Engineering",
    roles: ["Software Engineer", "Frontend Developer", "Backend Developer", "Full-Stack Developer",
            "Mobile Developer", "DevOps Engineer", "QA / Test Engineer", "Data Engineer"],
  },
  {
    family: "Data",
    roles: ["Data Analyst", "Data Scientist", "Business Analyst", "Machine Learning Engineer"],
  },
  {
    family: "Design",
    roles: ["UX Designer", "UI Designer", "Product Designer", "UX Researcher", "Graphic Designer"],
  },
  {
    family: "Product & project",
    roles: ["Product Manager", "Project Manager", "Program Manager", "Scrum Master"],
  },
  {
    family: "Business",
    roles: ["Marketing Coordinator", "Marketing Manager", "Content Writer", "Social Media Manager",
            "Sales Representative", "Account Manager", "Customer Success Manager",
            "Customer Support Representative", "Operations Coordinator", "HR Coordinator",
            "Recruiter", "Financial Analyst", "Accountant"],
  },
  {
    family: "Other common",
    roles: ["Administrative Assistant", "Teacher", "Nurse", "Research Assistant", "Intern"],
  },
];

// "ux designer" → "Design". Not case-sensitive; a role not in the list → null.
function roleFamily(role) {
  const wanted = String(role || "").trim().toLowerCase();
  const group = ROLE_SUGGESTIONS.find((g) => g.roles.some((r) => r.toLowerCase() === wanted));
  return group ? group.family : null;
}
