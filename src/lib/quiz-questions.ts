/**
 * Quiz game question bank (English) — Phase 7 (v3 Day 61–70): 150 questions.
 * 9 categories (Bangladesh GK emphasized) + mixed mode + seeded daily picker.
 * Every question carries a difficulty tag (easy/medium/hard) shown in play
 * and usable for smarter picking.
 */

import { mulberry32, seededShuffle } from '@/lib/daily'

export type QuizDifficulty = 'easy' | 'medium' | 'hard'

export interface QuizQuestion {
  question: string
  options: string[]
  /** index of the correct option (0-3) */
  answer: number
  category: QuizCategoryId
  difficulty: QuizDifficulty
}

export type QuizCategoryId =
  | 'gk'
  | 'science'
  | 'history'
  | 'geography'
  | 'sports'
  | 'tech'
  | 'movies'
  | 'bd'
  | 'math'
  | 'mixed'

export interface QuizCategory {
  id: QuizCategoryId
  name: string
  emoji: string
  /** Tailwind classes — card border/highlight */
  accent: string
  description: string
}

export const QUIZ_CATEGORIES: QuizCategory[] = [
  {
    id: 'gk',
    name: 'General',
    emoji: '🌐',
    accent: 'border-amber-500/60 hover:border-amber-400',
    description: 'World & everyday knowledge',
  },
  {
    id: 'science',
    name: 'Science',
    emoji: '🔬',
    accent: 'border-emerald-500/60 hover:border-emerald-400',
    description: 'Matter, life & the universe',
  },
  {
    id: 'history',
    name: 'History',
    emoji: '🏛️',
    accent: 'border-rose-500/60 hover:border-rose-400',
    description: 'Empires, wars & milestones',
  },
  {
    id: 'geography',
    name: 'Geography',
    emoji: '🌍',
    accent: 'border-teal-500/60 hover:border-teal-400',
    description: 'Earth, rivers & mountains',
  },
  {
    id: 'sports',
    name: 'Sports',
    emoji: '🏏',
    accent: 'border-orange-500/60 hover:border-orange-400',
    description: 'Cricket, football & more',
  },
  {
    id: 'tech',
    name: 'Technology',
    emoji: '💻',
    accent: 'border-violet-500/60 hover:border-violet-400',
    description: 'Computers & the internet',
  },
  {
    id: 'movies',
    name: 'Movies',
    emoji: '🎬',
    accent: 'border-rose-500/60 hover:border-rose-400',
    description: 'Films, superheroes & animation',
  },
  {
    id: 'bd',
    name: 'Bangladesh GK',
    emoji: '🇧🇩',
    accent: 'border-green-500/60 hover:border-green-400',
    description: 'Bangladesh history, culture & places',
  },
  {
    id: 'math',
    name: 'Math Blitz',
    emoji: '➗',
    accent: 'border-cyan-500/60 hover:border-cyan-400',
    description: 'Fast mental math challenges',
  },
  {
    id: 'mixed',
    name: 'Mixed',
    emoji: '🎲',
    accent: 'border-zinc-400/60 hover:border-zinc-200',
    description: 'Everything together',
  },
]

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  // ---------- General (16) ----------
  { category: 'gk', difficulty: 'easy', question: 'What is the capital of Japan?', options: ['Osaka', 'Kyoto', 'Tokyo', 'Seoul'], answer: 2 },
  { category: 'gk', difficulty: 'easy', question: 'How many colors are in a rainbow?', options: ['5', '6', '7', '8'], answer: 2 },
  { category: 'gk', difficulty: 'easy', question: 'Which is the largest animal on Earth?', options: ['African elephant', 'Blue whale', 'Giraffe', 'Great white shark'], answer: 1 },
  { category: 'gk', difficulty: 'medium', question: 'How many minutes are in a full day?', options: ['1200', '1440', '1600', '2400'], answer: 1 },
  { category: 'gk', difficulty: 'easy', question: 'What do bees collect from flowers?', options: ['Pollen and nectar', 'Water only', 'Leaves', 'Seeds'], answer: 0 },
  { category: 'gk', difficulty: 'medium', question: 'Which language has the most native speakers?', options: ['English', 'Spanish', 'Mandarin Chinese', 'Hindi'], answer: 2 },
  { category: 'gk', difficulty: 'medium', question: 'Which metal is liquid at room temperature?', options: ['Mercury', 'Lead', 'Tin', 'Zinc'], answer: 0 },
  { category: 'gk', difficulty: 'easy', question: 'How many players are on the field per team in a soccer match?', options: ['9', '10', '11', '12'], answer: 2 },
  { category: 'gk', difficulty: 'hard', question: 'Which blood type is known as the universal donor?', options: ['A', 'B', 'AB', 'O negative'], answer: 3 },
  { category: 'gk', difficulty: 'easy', question: 'What is the national flower of Bangladesh?', options: ['Rose', 'Water lily (Shapla)', 'Sunflower', 'Lotus'], answer: 1 },
  { category: 'gk', difficulty: 'easy', question: 'How many continents are there on Earth?', options: ['5', '6', '7', '8'], answer: 2 },
  { category: 'gk', difficulty: 'easy', question: 'Which is the most spoken language in Bangladesh?', options: ['English', 'Bengali', 'Urdu', 'Hindi'], answer: 1 },
  { category: 'gk', difficulty: 'easy', question: 'How many days are there in a leap year?', options: ['364', '365', '366', '367'], answer: 2 },
  { category: 'gk', difficulty: 'medium', question: 'Which is the longest wall in the world?', options: ['Berlin Wall', 'Great Wall of China', 'Hadrian’s Wall', 'Western Wall'], answer: 1 },
  { category: 'gk', difficulty: 'easy', question: 'What is the currency of the United States?', options: ['Euro', 'Pound', 'Dollar', 'Yen'], answer: 2 },
  { category: 'gk', difficulty: 'easy', question: 'Which vegetable famously makes people cry when cut?', options: ['Carrot', 'Onion', 'Potato', 'Cucumber'], answer: 1 },

  // ---------- Science (16) ----------
  { category: 'science', difficulty: 'easy', question: 'What is the chemical formula of water?', options: ['CO₂', 'H₂O', 'O₂', 'NaCl'], answer: 1 },
  { category: 'science', difficulty: 'easy', question: 'Which is the largest organ of the human body?', options: ['Heart', 'Liver', 'Skin', 'Brain'], answer: 2 },
  { category: 'science', difficulty: 'easy', question: 'Which planet is called the "Red Planet"?', options: ['Venus', 'Mars', 'Jupiter', 'Saturn'], answer: 1 },
  { category: 'science', difficulty: 'easy', question: 'Plants make food through which process?', options: ['Respiration', 'Photosynthesis', 'Evaporation', 'Pollination'], answer: 1 },
  { category: 'science', difficulty: 'medium', question: 'How long does sunlight take to reach Earth?', options: ['8 seconds', '8 minutes', '8 hours', '80 minutes'], answer: 1 },
  { category: 'science', difficulty: 'easy', question: 'What is the normal human body temperature?', options: ['36°C', '37°C', '38°C', '39°C'], answer: 1 },
  { category: 'science', difficulty: 'medium', question: 'What is the hardest natural material on Earth?', options: ['Iron', 'Graphite', 'Diamond', 'Quartz'], answer: 2 },
  { category: 'science', difficulty: 'easy', question: 'At sea level, water boils at what temperature?', options: ['90°C', '100°C', '110°C', '120°C'], answer: 1 },
  { category: 'science', difficulty: 'medium', question: 'How many bones are in an adult human body?', options: ['106', '206', '306', '406'], answer: 1 },
  { category: 'science', difficulty: 'hard', question: 'What does DNA stand for?', options: ['Deoxyribonucleic acid', 'Dinucleic acid', 'Diribonucleic acid', 'Double nucleic acid'], answer: 0 },
  { category: 'science', difficulty: 'easy', question: 'Which gas do plants absorb from the air for photosynthesis?', options: ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Hydrogen'], answer: 1 },
  { category: 'science', difficulty: 'easy', question: 'Which force pulls objects toward the Earth?', options: ['Magnetism', 'Gravity', 'Friction', 'Electricity'], answer: 1 },
  { category: 'science', difficulty: 'medium', question: 'Which is the smallest planet in our solar system?', options: ['Mars', 'Mercury', 'Venus', 'Pluto'], answer: 1 },
  { category: 'science', difficulty: 'medium', question: 'How many chambers does the human heart have?', options: ['2', '3', '4', '6'], answer: 2 },
  { category: 'science', difficulty: 'easy', question: 'Which planet is famous for its bright rings?', options: ['Saturn', 'Mars', 'Mercury', 'Neptune'], answer: 0 },
  { category: 'science', difficulty: 'hard', question: 'Which metal conducts electricity the best?', options: ['Copper', 'Silver', 'Gold', 'Aluminum'], answer: 1 },

  // ---------- History (16) ----------
  { category: 'history', difficulty: 'easy', question: 'The Great Pyramids are located in which country?', options: ['Greece', 'Egypt', 'Iraq', 'Turkey'], answer: 1 },
  { category: 'history', difficulty: 'easy', question: 'Who was the first President of the United States?', options: ['Thomas Jefferson', 'George Washington', 'Abraham Lincoln', 'John Adams'], answer: 1 },
  { category: 'history', difficulty: 'easy', question: 'The Taj Mahal is located in which country?', options: ['Pakistan', 'India', 'Bangladesh', 'Afghanistan'], answer: 1 },
  { category: 'history', difficulty: 'easy', question: 'In which year did World War I begin?', options: ['1912', '1914', '1916', '1918'], answer: 1 },
  { category: 'history', difficulty: 'easy', question: 'Who was known as the leader of nonviolent Indian independence?', options: ['Nehru', 'Bose', 'Mahatma Gandhi', 'Patel'], answer: 2 },
  { category: 'history', difficulty: 'easy', question: 'In which year did Bangladesh gain independence?', options: ['1947', '1952', '1971', '1974'], answer: 2 },
  { category: 'history', difficulty: 'medium', question: 'The Berlin Wall fell in which year?', options: ['1985', '1989', '1991', '1993'], answer: 1 },
  { category: 'history', difficulty: 'medium', question: 'Who invented the printing press?', options: ['Leonardo da Vinci', 'Johannes Gutenberg', 'Galileo Galilei', 'Isaac Newton'], answer: 1 },
  { category: 'history', difficulty: 'medium', question: 'Which ancient civilization built Machu Picchu?', options: ['Aztec', 'Maya', 'Inca', 'Olmec'], answer: 2 },
  { category: 'history', difficulty: 'medium', question: 'The Sixty Dome Mosque (Shat Gambuj) is located in?', options: ['Dhaka', 'Sonargaon', 'Bagerhat', 'Chattogram'], answer: 2 },
  { category: 'history', difficulty: 'medium', question: 'Who built the Taj Mahal?', options: ['Akbar', 'Shah Jahan', 'Aurangzeb', 'Babur'], answer: 1 },
  { category: 'history', difficulty: 'medium', question: 'In which year did the Titanic sink?', options: ['1905', '1912', '1920', '1931'], answer: 1 },
  { category: 'history', difficulty: 'easy', question: 'Who was the first person to walk on the Moon?', options: ['Yuri Gagarin', 'Neil Armstrong', 'Buzz Aldrin', 'Michael Collins'], answer: 1 },
  { category: 'history', difficulty: 'easy', question: 'Which empire built the Colosseum in Rome?', options: ['Greek', 'Roman', 'Persian', 'Ottoman'], answer: 1 },
  { category: 'history', difficulty: 'hard', question: 'In which year was the Battle of Plassey fought?', options: ['1707', '1757', '1795', '1857'], answer: 1 },
  { category: 'history', difficulty: 'hard', question: 'Who was the first Prime Minister of Bangladesh?', options: ['Sheikh Mujibur Rahman', 'Tajuddin Ahmad', 'Maulana Bhasani', 'Ziaur Rahman'], answer: 1 },

  // ---------- Geography (16) ----------
  { category: 'geography', difficulty: 'easy', question: 'Which is the largest ocean on Earth?', options: ['Atlantic Ocean', 'Indian Ocean', 'Pacific Ocean', 'Arctic Ocean'], answer: 2 },
  { category: 'geography', difficulty: 'easy', question: 'Which is the highest mountain peak in the world?', options: ['K2', 'Kangchenjunga', 'Mount Everest', 'Makalu'], answer: 2 },
  { category: 'geography', difficulty: 'easy', question: 'What type of forest is the Sundarbans?', options: ['Deciduous forest', 'Mangrove forest', 'Pine forest', 'Bamboo forest'], answer: 1 },
  { category: 'geography', difficulty: 'medium', question: 'Which is the largest desert in the world?', options: ['Gobi', 'Thar', 'Sahara', 'Kalahari'], answer: 2 },
  { category: 'geography', difficulty: 'easy', question: 'Which continent is called the "Dark Continent"?', options: ['Asia', 'Africa', 'Australia', 'South America'], answer: 1 },
  { category: 'geography', difficulty: 'medium', question: 'What percentage of the Earth\'s surface is water?', options: ['51%', '61%', '71%', '81%'], answer: 2 },
  { category: 'geography', difficulty: 'medium', question: 'Which is the largest island in the world?', options: ['Madagascar', 'Borneo', 'Greenland', 'Sumatra'], answer: 2 },
  { category: 'geography', difficulty: 'medium', question: 'Which is the longest river in the world?', options: ['Amazon', 'Nile', 'Yangtze', 'Ganges'], answer: 1 },
  { category: 'geography', difficulty: 'easy', question: 'Cox\'s Bazar sea beach is famous for being?', options: ['The deepest sea point', 'The longest natural sea beach', 'A coral island', 'A volcano site'], answer: 1 },
  { category: 'geography', difficulty: 'hard', question: 'Which country has the most time zones?', options: ['USA', 'Russia', 'China', 'France'], answer: 3 },
  { category: 'geography', difficulty: 'easy', question: 'Which country is called the "Land of the Rising Sun"?', options: ['China', 'Japan', 'Korea', 'Thailand'], answer: 1 },
  { category: 'geography', difficulty: 'medium', question: 'Which river flows through Dhaka?', options: ['Karnaphuli', 'Buriganga', 'Surma', 'Teesta'], answer: 1 },
  { category: 'geography', difficulty: 'medium', question: 'What is the capital of Australia?', options: ['Sydney', 'Melbourne', 'Canberra', 'Perth'], answer: 2 },
  { category: 'geography', difficulty: 'hard', question: 'Which is the deepest point in the oceans?', options: ['Java Trench', 'Mariana Trench', 'Tonga Trench', 'Puerto Rico Trench'], answer: 1 },
  { category: 'geography', difficulty: 'easy', question: 'Mount Kilimanjaro is located on which continent?', options: ['Asia', 'Africa', 'South America', 'Europe'], answer: 1 },
  { category: 'geography', difficulty: 'easy', question: 'The Amazon rainforest is mostly in which country?', options: ['Peru', 'Colombia', 'Brazil', 'Bolivia'], answer: 2 },

  // ---------- Sports (16) ----------
  { category: 'sports', difficulty: 'easy', question: 'How many balls are in one over in cricket?', options: ['4', '5', '6', '8'], answer: 2 },
  { category: 'sports', difficulty: 'easy', question: 'What is the national sport of Bangladesh?', options: ['Football', 'Cricket', 'Kabaddi', 'Hockey'], answer: 2 },
  { category: 'sports', difficulty: 'easy', question: 'How often is the FIFA World Cup held?', options: ['Every 2 years', 'Every 3 years', 'Every 4 years', 'Every 5 years'], answer: 2 },
  { category: 'sports', difficulty: 'easy', question: 'Which country hosted the 2022 FIFA World Cup?', options: ['Russia', 'Qatar', 'Brazil', 'France'], answer: 1 },
  { category: 'sports', difficulty: 'easy', question: 'Wimbledon is a famous tournament of which sport?', options: ['Golf', 'Cricket', 'Tennis', 'Badminton'], answer: 2 },
  { category: 'sports', difficulty: 'easy', question: 'Which boxer was known as "The Greatest"?', options: ['Mike Tyson', 'Muhammad Ali', 'Floyd Mayweather', 'Manny Pacquiao'], answer: 1 },
  { category: 'sports', difficulty: 'medium', question: 'How many points win a badminton game (current rules)?', options: ['15', '21', '25', '30'], answer: 1 },
  { category: 'sports', difficulty: 'medium', question: 'In which year did Bangladesh get Test cricket status?', options: ['1997', '1999', '2000', '2002'], answer: 2 },
  { category: 'sports', difficulty: 'easy', question: 'How many rings are on the Olympic flag?', options: ['4', '5', '6', '7'], answer: 1 },
  { category: 'sports', difficulty: 'easy', question: 'Usain Bolt is a legend of which sport?', options: ['Swimming', 'Sprinting', 'Long jump', 'Cycling'], answer: 1 },
  { category: 'sports', difficulty: 'easy', question: 'How many players from one cricket team field at a time?', options: ['9', '10', '11', '12'], answer: 2 },
  { category: 'sports', difficulty: 'easy', question: 'Which country won the FIFA World Cup 2022?', options: ['France', 'Brazil', 'Argentina', 'England'], answer: 2 },
  { category: 'sports', difficulty: 'easy', question: 'Shakib Al Hasan is a world-famous Bangladeshi…?', options: ['Footballer', 'Cricketer', 'Swimmer', 'Chess player'], answer: 1 },
  { category: 'sports', difficulty: 'medium', question: 'In tennis, a score of zero is called…?', options: ['Nil', 'Love', 'Duck', 'Blank'], answer: 1 },
  { category: 'sports', difficulty: 'hard', question: 'What is the full marathon distance?', options: ['32.195 km', '42.195 km', '50 km', '21.0975 km'], answer: 1 },
  { category: 'sports', difficulty: 'easy', question: 'Where were the 2020 Summer Olympics held?', options: ['Beijing', 'Rio de Janeiro', 'Tokyo', 'London'], answer: 2 },

  // ---------- Technology (16) ----------
  { category: 'tech', difficulty: 'easy', question: 'What is called the "brain" of the computer?', options: ['RAM', 'CPU', 'HDD', 'GPU'], answer: 1 },
  { category: 'tech', difficulty: 'easy', question: 'What does WWW stand for?', options: ['World Wide Web', 'World Web Wide', 'Wide World Web', 'Web World Wide'], answer: 0 },
  { category: 'tech', difficulty: 'easy', question: 'Android OS is developed by which company?', options: ['Apple', 'Microsoft', 'Google', 'Samsung'], answer: 2 },
  { category: 'tech', difficulty: 'easy', question: 'RAM is what type of memory?', options: ['Permanent', 'Temporary (volatile)', 'Magnetic', 'Optical'], answer: 1 },
  { category: 'tech', difficulty: 'easy', question: '1 Kilobyte (KB) equals how many bytes?', options: ['100', '512', '1024', '2048'], answer: 2 },
  { category: 'tech', difficulty: 'easy', question: 'Which of the following is a search engine?', options: ['Facebook', 'Google', 'WhatsApp', 'Instagram'], answer: 1 },
  { category: 'tech', difficulty: 'easy', question: 'HTML is used to create what?', options: ['Desktop software', 'Web pages', 'Game consoles', 'Printer drivers'], answer: 1 },
  { category: 'tech', difficulty: 'easy', question: 'What is the short form of Artificial Intelligence?', options: ['AI', 'AR', 'VR', 'ML'], answer: 0 },
  { category: 'tech', difficulty: 'medium', question: 'What does "HTTP" stand for?', options: ['HyperText Transfer Protocol', 'High Transfer Text Protocol', 'Hyper Transfer Type Protocol', 'Home Text Transfer Protocol'], answer: 0 },
  { category: 'tech', difficulty: 'easy', question: 'Which company created the iPhone?', options: ['Samsung', 'Apple', 'Nokia', 'Sony'], answer: 1 },
  { category: 'tech', difficulty: 'medium', question: 'What does "CPU" stand for?', options: ['Central Processing Unit', 'Computer Personal Unit', 'Central Program Utility', 'Core Processing Utility'], answer: 0 },
  { category: 'tech', difficulty: 'easy', question: 'Which company makes the Windows operating system?', options: ['Apple', 'Google', 'Microsoft', 'IBM'], answer: 2 },
  { category: 'tech', difficulty: 'hard', question: 'Who is known as the "father of the computer"?', options: ['Alan Turing', 'Charles Babbage', 'John von Neumann', 'Bill Gates'], answer: 1 },
  { category: 'tech', difficulty: 'easy', question: 'What does "App" stand for?', options: ['Appendix', 'Application', 'Appointment', 'Apparatus'], answer: 1 },
  { category: 'tech', difficulty: 'medium', question: 'Which company developed ChatGPT?', options: ['Google', 'Meta', 'OpenAI', 'Amazon'], answer: 2 },
  { category: 'tech', difficulty: 'medium', question: 'What does "USB" stand for?', options: ['Universal Serial Bus', 'United System Board', 'Universal Storage Box', 'User Setup Button'], answer: 0 },

  // ---------- Movies (12) ----------
  { category: 'movies', difficulty: 'easy', question: 'Which movie features the song "My Heart Will Go On"?', options: ['Titanic', 'Avatar', 'The Lion King', 'Gladiator'], answer: 0 },
  { category: 'movies', difficulty: 'easy', question: 'What is the real name of Iron Man in the MCU?', options: ['Steve Rogers', 'Bruce Banner', 'Tony Stark', 'Thor Odinson'], answer: 2 },
  { category: 'movies', difficulty: 'easy', question: 'Which animated movie features a clownfish searching for his son?', options: ['Moana', 'Finding Nemo', 'Up', 'Ratatouille'], answer: 1 },
  { category: 'movies', difficulty: 'medium', question: 'Who directed the movie "Titanic"?', options: ['Steven Spielberg', 'Christopher Nolan', 'James Cameron', 'Ridley Scott'], answer: 2 },
  { category: 'movies', difficulty: 'easy', question: 'In which movie would you hear "May the Force be with you"?', options: ['Star Trek', 'Star Wars', 'Dune', 'The Matrix'], answer: 1 },
  { category: 'movies', difficulty: 'easy', question: 'Which movie features a lion cub named Simba?', options: ['Madagascar', 'The Jungle Book', 'The Lion King', 'Zootopia'], answer: 2 },
  { category: 'movies', difficulty: 'medium', question: 'What is the highest-grossing film of all time (as of 2024)?', options: ['Avengers: Endgame', 'Avatar', 'Titanic', 'Star Wars: The Force Awakens'], answer: 1 },
  { category: 'movies', difficulty: 'easy', question: 'Which superhero protects Gotham City?', options: ['Superman', 'Spider-Man', 'Batman', 'Iron Man'], answer: 2 },
  { category: 'movies', difficulty: 'easy', question: 'In "Finding Nemo", what kind of fish is Nemo?', options: ['Angelfish', 'Clownfish', 'Pufferfish', 'Swordfish'], answer: 1 },
  { category: 'movies', difficulty: 'easy', question: 'Which movie features the character Jack Sparrow?', options: ['Pirates of the Caribbean', 'Indiana Jones', 'The Mummy', 'King Kong'], answer: 0 },
  { category: 'movies', difficulty: 'easy', question: 'Which animated movie features the song "Let It Go"?', options: ['Moana', 'Tangled', 'Frozen', 'Encanto'], answer: 2 },
  { category: 'movies', difficulty: 'easy', question: 'Who played Jack Dawson in the movie "Titanic"?', options: ['Brad Pitt', 'Leonardo DiCaprio', 'Johnny Depp', 'Matt Damon'], answer: 1 },

  // ---------- Bangladesh GK (30 — Phase 7 emphasis) ----------
  { category: 'bd', difficulty: 'easy', question: 'What is the capital of Bangladesh?', options: ['Chattogram', 'Dhaka', 'Khulna', 'Sylhet'], answer: 1 },
  { category: 'bd', difficulty: 'easy', question: 'Which is the national fruit of Bangladesh?', options: ['Mango', 'Jackfruit', 'Banana', 'Litchi'], answer: 1 },
  { category: 'bd', difficulty: 'medium', question: 'Which river is the longest in Bangladesh?', options: ['Padma', 'Meghna', 'Jamuna', 'Karnaphuli'], answer: 1 },
  { category: 'bd', difficulty: 'easy', question: 'What is the national animal of Bangladesh?', options: ['Tiger', 'Elephant', 'Deer', 'Peacock'], answer: 0 },
  { category: 'bd', difficulty: 'easy', question: 'Which sea is to the south of Bangladesh?', options: ['Arabian Sea', 'Bay of Bengal', 'Indian Ocean', 'Pacific Ocean'], answer: 1 },
  { category: 'bd', difficulty: 'medium', question: 'What is the national fish of Bangladesh?', options: ['Rui', 'Ilish (Hilsa)', 'Katla', 'Prawn'], answer: 1 },
  { category: 'bd', difficulty: 'easy', question: 'Which city is known as the port city of Bangladesh?', options: ['Dhaka', 'Sylhet', 'Chattogram', 'Rajshahi'], answer: 2 },
  { category: 'bd', difficulty: 'medium', question: 'In which year did the Language Movement take place?', options: ['1947', '1952', '1969', '1971'], answer: 1 },
  { category: 'bd', difficulty: 'easy', question: 'What is the national tree of Bangladesh?', options: ['Banyan', 'Mango tree', 'Mangrove', 'Palm'], answer: 1 },
  { category: 'bd', difficulty: 'medium', question: 'Which is the largest division of Bangladesh by area?', options: ['Dhaka', 'Chattogram', 'Rajshahi', 'Khulna'], answer: 1 },
  { category: 'bd', difficulty: 'easy', question: 'Who is called the "Father of the Nation" of Bangladesh?', options: ['Sheikh Mujibur Rahman', 'Tajuddin Ahmad', 'Ziaur Rahman', 'Maulana Bhasani'], answer: 0 },
  { category: 'bd', difficulty: 'easy', question: 'What is the national anthem of Bangladesh?', options: ['Amar Shonar Bangla', 'Chal Chal Chal', 'Namo Namo', 'Shonar Bangla Ami Tomay'], answer: 0 },
  { category: 'bd', difficulty: 'easy', question: 'When is Victory Day (Bijoy Dibosh) celebrated?', options: ['March 26', 'December 16', 'February 21', 'April 17'], answer: 1 },
  { category: 'bd', difficulty: 'easy', question: 'When is Independence Day celebrated in Bangladesh?', options: ['March 26', 'December 16', 'March 7', 'December 14'], answer: 0 },
  { category: 'bd', difficulty: 'medium', question: 'Which Bangladeshi won the Nobel Peace Prize in 2006?', options: ['Muhammad Yunus', 'Amartya Sen', 'Fazlur Rahman Khan', 'Muhammed Zafar Iqbal'], answer: 0 },
  { category: 'bd', difficulty: 'medium', question: 'What is the name of Bangladesh\'s first satellite?', options: ['Bangabandhu-1', 'Bangla Star-1', 'BD-SAT', 'Sonar Bangla-1'], answer: 0 },
  { category: 'bd', difficulty: 'easy', question: 'What is the currency of Bangladesh?', options: ['Rupee', 'Taka', 'Rupiah', 'Poysha'], answer: 1 },
  { category: 'bd', difficulty: 'medium', question: 'The National Martyrs\' Memorial (Sriti Shoudho) is located in?', options: ['Gazipur', 'Savar', 'Manikganj', 'Narayanganj'], answer: 1 },
  { category: 'bd', difficulty: 'medium', question: 'Ahsan Manzil, the Pink Palace, is located in which city?', options: ['Dhaka', 'Khulna', 'Rajshahi', 'Barishal'], answer: 0 },
  { category: 'bd', difficulty: 'medium', question: 'Kaptai Lake is located in which district?', options: ['Bandarban', 'Khagrachhari', 'Rangamati', 'Sylhet'], answer: 2 },
  { category: 'bd', difficulty: 'hard', question: 'The Padma Bridge connects Munshiganj with which district?', options: ['Shariatpur', 'Faridpur', 'Madaripur', 'Gopalganj'], answer: 0 },
  { category: 'bd', difficulty: 'easy', question: 'Which famous animal lives in the Sundarbans?', options: ['Lion', 'Royal Bengal Tiger', 'Elephant', 'Rhino'], answer: 1 },
  { category: 'bd', difficulty: 'medium', question: 'Saint Martin\'s Island is Bangladesh\'s only…?', options: ['Volcanic island', 'Coral island', 'River island', 'Floating island'], answer: 1 },
  { category: 'bd', difficulty: 'easy', question: 'What does "Ekushey February" (21 February) commemorate?', options: ['Independence Day', 'The Language Movement martyrs', 'Victory Day', 'May Day'], answer: 1 },
  { category: 'bd', difficulty: 'medium', question: 'Sajek Valley is located in which district?', options: ['Bandarban', 'Khagrachhari', 'Rangamati', 'Sylhet'], answer: 2 },
  { category: 'bd', difficulty: 'medium', question: 'Ratargul Swamp Forest is located in which district?', options: ['Moulvibazar', 'Habiganj', 'Sunamganj', 'Sylhet'], answer: 3 },
  { category: 'bd', difficulty: 'medium', question: 'Which is the oldest university in Bangladesh?', options: ['Jagannath University', 'University of Dhaka', 'Rajshahi University', 'Chittagong University'], answer: 1 },
  { category: 'bd', difficulty: 'hard', question: 'The Brahmaputra River is called what inside Bangladesh?', options: ['Padma', 'Jamuna', 'Gorai', 'Feni'], answer: 1 },
  { category: 'bd', difficulty: 'easy', question: 'Which city is known as the tea capital of Bangladesh?', options: ['Sylhet', 'Chattogram', 'Rangpur', 'Mymensingh'], answer: 0 },
  { category: 'bd', difficulty: 'easy', question: 'What is the national bird of Bangladesh?', options: ['Doel (Oriental Magpie-Robin)', 'Crow', 'Kingfisher', 'Shalik'], answer: 0 },

  // ---------- Math Blitz (12) ----------
  { category: 'math', difficulty: 'medium', question: 'What is 15% of 200?', options: ['15', '25', '30', '35'], answer: 2 },
  { category: 'math', difficulty: 'easy', question: 'What is 12 × 12?', options: ['124', '132', '144', '156'], answer: 2 },
  { category: 'math', difficulty: 'medium', question: 'What is the next number: 2, 4, 8, 16, ...?', options: ['24', '30', '32', '64'], answer: 2 },
  { category: 'math', difficulty: 'easy', question: 'What is 100 ÷ 4?', options: ['20', '25', '30', '40'], answer: 1 },
  { category: 'math', difficulty: 'easy', question: 'What is the value of π (pi) rounded to 2 decimals?', options: ['3.12', '3.14', '3.16', '3.18'], answer: 1 },
  { category: 'math', difficulty: 'medium', question: 'What is 7 + 8 × 2?', options: ['22', '30', '23', '15'], answer: 2 },
  { category: 'math', difficulty: 'easy', question: 'How many sides does a hexagon have?', options: ['5', '6', '7', '8'], answer: 1 },
  { category: 'math', difficulty: 'easy', question: 'What is the square root of 144?', options: ['10', '11', '12', '14'], answer: 2 },
  { category: 'math', difficulty: 'medium', question: 'If a shirt costs 400 taka with a 25% discount, what do you pay?', options: ['300 taka', '320 taka', '350 taka', '375 taka'], answer: 0 },
  { category: 'math', difficulty: 'medium', question: 'What is 2⁵ (2 to the power 5)?', options: ['16', '25', '32', '64'], answer: 2 },
  { category: 'math', difficulty: 'easy', question: 'What is 9 × 9?', options: ['72', '81', '89', '99'], answer: 1 },
  { category: 'math', difficulty: 'hard', question: 'What comes next: 1, 1, 2, 3, 5, 8, ...?', options: ['11', '12', '13', '15'], answer: 2 },
]

/** Human label per difficulty — i18n keys live in quiz.diffEasy etc. */
export const DIFFICULTY_KEY: Record<QuizDifficulty, 'diffEasy' | 'diffMedium' | 'diffHard'> = {
  easy: 'diffEasy',
  medium: 'diffMedium',
  hard: 'diffHard',
}

/** Tailwind chip classes per difficulty (shared by quiz UI). */
export const DIFFICULTY_STYLE: Record<QuizDifficulty, string> = {
  easy: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  medium: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  hard: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
}

/** Pick random questions from a category (options are shuffled too). */
export function pickQuizQuestions(category: QuizCategoryId, count = 10): QuizQuestion[] {
  const pool =
    category === 'mixed' ? QUIZ_QUESTIONS : QUIZ_QUESTIONS.filter((q) => q.category === category)

  const shuffled = [...pool].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, Math.min(count, shuffled.length)).map((q) => {
    const paired = q.options.map((opt, i) => ({ opt, correct: i === q.answer }))
    const shuffledOptions = paired.sort(() => Math.random() - 0.5)
    return {
      ...q,
      options: shuffledOptions.map((p) => p.opt),
      answer: shuffledOptions.findIndex((p) => p.correct),
    }
  })
}

/**
 * DAILY CHALLENGE picker — fully deterministic per seed: every player on the
 * same date gets the exact same 10 questions AND option order.
 */
export function pickDailyQuizQuestions(seed: number, count = 10): QuizQuestion[] {
  const rng = mulberry32(seed)
  const pool = seededShuffle(QUIZ_QUESTIONS, rng).slice(0, Math.min(count, QUIZ_QUESTIONS.length))
  return pool.map((q) => {
    const paired = q.options.map((opt, i) => ({ opt, correct: i === q.answer }))
    const shuffledOptions = seededShuffle(paired, rng)
    return {
      ...q,
      options: shuffledOptions.map((p) => p.opt),
      answer: shuffledOptions.findIndex((p) => p.correct),
    }
  })
}
