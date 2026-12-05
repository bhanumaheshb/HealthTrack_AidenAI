import { openDatabase } from '../server/database.js';
import { AuthRepository } from '../server/repositories/auth-repository.js';
import { hashPassword } from '../server/security/passwords.js';
import { DEMO_ACCOUNT } from '../shared/auth.js';
import { SymptomRepository } from '../server/repositories/symptom-repository.js';
import { DEMO_PATIENT_ID, type SymptomType } from '../shared/symptoms.js';

const db = openDatabase(process.env.DATABASE_PATH ?? './data/healthtrack.sqlite');
const repository = new SymptomRepository(db);
const accounts = new AuthRepository(db);
if (!accounts.findByEmail(DEMO_ACCOUNT.email) && !accounts.findById(DEMO_PATIENT_ID)) {
  accounts.create(
    'Ravi Kiran',
    DEMO_ACCOUNT.email,
    await hashPassword(DEMO_ACCOUNT.password),
    DEMO_PATIENT_ID,
  );
  console.log('Fictional demo account created: ravi.kiran@healthtrack.demo');
}
try {
  if (repository.list(DEMO_PATIENT_ID).length) {
    console.log('Demo patient already has entries. Existing data was preserved.');
  } else {
    const samples: Array<[number, number, SymptomType, number, string]> = [
      [28, 9, 'Headache', 6, 'Dull headache after a long morning at my desk.'],
      [26, 17, 'Fatigue', 7, 'Felt tired in the afternoon, even after a full night of sleep.'],
      [24, 10, 'Headache', 5, 'Pressure around my temples. Took a break from screens.'],
      [22, 14, 'Body pain', 6, 'Tightness in my shoulders and upper back.'],
      [20, 9, 'Fatigue', 5, 'Slow start this morning. Energy improved after breakfast.'],
      [18, 18, 'Nausea', 4, 'Mild nausea after dinner, settled within an hour.'],
      [16, 11, 'Headache', 6, 'Headache returned late morning. Rested in a quiet room.'],
      [14, 15, 'Fatigue', 5, 'Needed an afternoon rest after a busy morning.'],
      [12, 10, 'Body pain', 4, 'Some shoulder discomfort after working.'],
      [10, 14, 'Headache', 4, 'Mild headache in the afternoon.'],
      [8, 9, 'Fatigue', 3, 'A little tired when I woke up.'],
      [6, 16, 'Nausea', 3, 'Brief nausea after lunch.'],
      [4, 10, 'Headache', 4, 'Light pressure at the front of my head.'],
      [3, 14, 'Body pain', 3, 'Mild stiffness in my neck after sitting.'],
      [2, 9, 'Fatigue', 3, 'Lower energy this morning, better after a short walk.'],
      [1, 11, 'Headache', 2, 'A slight headache after screen time.'],
    ];
    for (const [daysAgo, hour, symptom, severity, description] of samples) {
      const timestamp = new Date();
      timestamp.setDate(timestamp.getDate() - daysAgo);
      timestamp.setHours(hour, 20, 0, 0);
      repository.create({
        patientId: DEMO_PATIENT_ID,
        symptom,
        severity,
        description,
        timestamp: timestamp.toISOString(),
      });
    }
    console.log(`Added ${samples.length} fictional symptom logs for ${DEMO_PATIENT_ID}.`);
  }
} finally {
  db.close();
}
