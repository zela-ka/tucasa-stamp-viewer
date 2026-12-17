/** Display existing service errors in English without changing service behaviour. */
export function englishSummitMessage(message: string): string {
  const messages: Record<string, string> = {
    'Ingia kwanza': 'Please sign in first.',
    'Summit haipo': 'This Summit does not exist.',
    'Usajili umefungwa': 'Registration is closed.',
    'Nafasi zimejaa': 'This Summit is fully booked.',
    'Kamilisha taarifa zako za TIMS': 'Please complete your TIMS profile.',
    'Super Admin pekee': 'Only Super Admins can perform this action.',
    'Taarifa si sahihi': 'The submitted information is invalid.',
    'Eneo halipo': 'The selected area does not exist.',
    'Hakuna namba sahihi kwenye eneo hili': 'There are no valid phone numbers in this area.',
    'Huduma ya SMS haijakamilika': 'The SMS service is not configured.',
    'Imeshindikana. Angalia historia kabla ya kujaribu tena.': 'Unable to complete the request. Check the message history before trying again.',
  };
  return messages[message] || message;
}
