export const calculateAgeDetails = (day: string, month: string, year: string) => {
  if (!day || !month || !year) return { age: "", type: "" };
  
  const birthDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
  const today = new Date();
  const ageInMilliseconds = today.getTime() - birthDate.getTime();
  const ageInDays = ageInMilliseconds / (1000 * 60 * 60 * 24);
  
  if (ageInDays < 30) {
    return { age: Math.floor(ageInDays).toString(), type: "days" };
  } else if (ageInDays < 365) {
    return { age: Math.floor(ageInDays / 30).toString(), type: "months" };
  } else {
    const years = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    const adjustedYears = monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate()) 
      ? years - 1 
      : years;
    return { age: adjustedYears.toString(), type: "years" };
  }
};