const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

const courseTitle = 'Tiếng Anh cơ bản';

const units = [
  {
    title: 'Chào hỏi',
    lessons: [
      {
        title: 'Chào hỏi cơ bản',
        words: [['Hello', 'Xin chào'], ['Good morning', 'Chào buổi sáng'], ['Goodbye', 'Tạm biệt'], ['Please', 'Làm ơn']],
        grammar: {
          prompt: 'Buổi sáng, bạn gặp cô giáo. Câu chào nào phù hợp nhất?',
          choices: ['Good morning, teacher.', 'Good night, teacher.', 'Goodbye, teacher.'],
          answer: 'Good morning, teacher.',
          explanation: '“Good morning” dùng để chào ai đó vào buổi sáng.',
        },
        blanks: [
          { sentence: '___, my name is Anna.', answer: 'Hello', wrong: ['Goodbye', 'Please'], explanation: '“Hello” là lời chào khi gặp ai đó.' },
          { sentence: '___, Mr. Lee. See you tomorrow.', answer: 'Goodbye', wrong: ['Good morning', 'Please'], explanation: '“Goodbye” là lời tạm biệt.' },
        ],
        audio: [
          { text: 'Good morning, Ben!', prompt: 'Bạn nghe thấy lời chào nào?', answer: 'Good morning', wrong: ['Good night', 'Goodbye'] },
          { text: 'Hello! How are you?', prompt: 'Người nói mở đầu bằng lời nào?', answer: 'Hello', wrong: ['Sorry', 'Goodbye'] },
        ],
      },
      {
        title: 'Giới thiệu bản thân',
        words: [['name', 'tên'], ['from', 'đến từ'], ['meet', 'gặp'], ['friend', 'bạn bè']],
        grammar: {
          prompt: 'Chọn câu đúng để giới thiệu tên của bạn.',
          choices: ['My name is Lan.', 'I name Lan.', 'Me is Lan.'],
          answer: 'My name is Lan.',
          explanation: 'Dùng cấu trúc “My name is + tên” để giới thiệu tên.',
        },
        blanks: [
          { sentence: 'My ___ is Tom.', answer: 'name', wrong: ['friend', 'meet'], explanation: '“My name is Tom” nghĩa là “Tên tôi là Tom”.' },
          { sentence: 'I am ___ Vietnam.', answer: 'from', wrong: ['meet', 'name'], explanation: 'Dùng “from” để nói bạn đến từ đâu.' },
        ],
        audio: [
          { text: 'My name is Mai. I am from Vietnam.', prompt: 'Người nói đến từ quốc gia nào?', answer: 'Vietnam', wrong: ['Canada', 'Japan'] },
          { text: 'Nice to meet you, Peter.', prompt: 'Người nói đang làm gì?', answer: 'Meeting someone', wrong: ['Saying goodbye', 'Ordering food'] },
        ],
      },
      {
        title: 'Hỏi thăm và cảm ơn',
        words: [['How are you?', 'Bạn khỏe không?'], ["I'm fine", 'Tôi khỏe'], ['Thank you', 'Cảm ơn bạn'], ['Sorry', 'Xin lỗi']],
        grammar: {
          prompt: 'Chọn câu trả lời tự nhiên cho “How are you?”',
          choices: ["I'm fine, thank you.", 'My name is Nam.', 'Good night.'],
          answer: "I'm fine, thank you.",
          explanation: '“I’m fine, thank you” là câu trả lời lịch sự khi được hỏi thăm.',
        },
        blanks: [
          { sentence: 'How ___ you today?', answer: 'are', wrong: ['is', 'am'], explanation: 'Với chủ ngữ “you”, động từ “be” là “are”.' },
          { sentence: "I'm fine, ___.", answer: 'thank you', wrong: ['goodbye', 'good night'], explanation: '“Thank you” có nghĩa là “Cảm ơn bạn”.' },
        ],
        audio: [
          { text: "How are you? I'm fine, thank you.", prompt: 'Người trả lời cảm thấy thế nào?', answer: "I'm fine", wrong: ['Sorry', 'Goodbye'] },
          { text: 'Thank you for your help.', prompt: 'Người nói đang làm gì?', answer: 'Saying thanks', wrong: ['Asking a name', 'Saying goodbye'] },
        ],
      },
    ],
  },
  {
    title: 'Gia đình',
    lessons: [
      {
        title: 'Các thành viên trong gia đình',
        words: [['father', 'bố'], ['mother', 'mẹ'], ['sister', 'chị/em gái'], ['brother', 'anh/em trai']],
        grammar: {
          prompt: 'Chọn từ đúng: “My ___ is a woman.”',
          choices: ['mother', 'father', 'brother'],
          answer: 'mother',
          explanation: '“Mother” có nghĩa là “mẹ”.',
        },
        blanks: [
          { sentence: 'My ___ is my dad.', answer: 'father', wrong: ['sister', 'mother'], explanation: '“Father” có nghĩa là “bố”.' },
          { sentence: 'I have one ___. She is ten.', answer: 'sister', wrong: ['brother', 'father'], explanation: '“Sister” là chị hoặc em gái.' },
        ],
        audio: [
          { text: 'This is my mother. Her name is Hoa.', prompt: 'Người nói giới thiệu ai?', answer: 'Mother', wrong: ['Father', 'Brother'] },
          { text: 'My brother is twelve years old.', prompt: 'Người thân nào mười hai tuổi?', answer: 'Brother', wrong: ['Sister', 'Mother'] },
        ],
      },
      {
        title: 'Mô tả gia đình',
        words: [['family', 'gia đình'], ['parents', 'bố mẹ'], ['child', 'đứa trẻ'], ['children', 'những đứa trẻ']],
        grammar: {
          prompt: 'Chọn câu đúng khi nói về hai đứa trẻ.',
          choices: ['They are children.', 'They are a child.', 'They is children.'],
          answer: 'They are children.',
          explanation: '“Children” là dạng số nhiều bất quy tắc của “child”.',
        },
        blanks: [
          { sentence: 'My ___ has four people.', answer: 'family', wrong: ['children', 'parents'], explanation: '“Family” có nghĩa là “gia đình”.' },
          { sentence: 'My ___ are kind. They are my mother and father.', answer: 'parents', wrong: ['child', 'children'], explanation: '“Parents” nghĩa là bố mẹ.' },
        ],
        audio: [
          { text: 'There are two children in my family.', prompt: 'Gia đình có bao nhiêu đứa trẻ?', answer: 'Two', wrong: ['One', 'Four'] },
          { text: 'My parents live in Hanoi.', prompt: 'Ai sống ở Hà Nội?', answer: 'Parents', wrong: ['Children', 'Friends'] },
        ],
      },
      {
        title: 'Tính từ sở hữu',
        words: [['my', 'của tôi'], ['your', 'của bạn'], ['his', 'của anh ấy'], ['her', 'của cô ấy']],
        grammar: {
          prompt: 'Lan có một chiếc túi. Chọn câu đúng.',
          choices: ['This is her bag.', 'This is his bag.', 'This is your bag.'],
          answer: 'This is her bag.',
          explanation: 'Dùng “her” để nói đồ vật thuộc về một người nữ.',
        },
        blanks: [
          { sentence: 'I have a book. This is ___ book.', answer: 'my', wrong: ['his', 'her'], explanation: 'Dùng “my” trước danh từ để nói đồ vật của tôi.' },
          { sentence: 'Nam has a bike. This is ___ bike.', answer: 'his', wrong: ['my', 'her'], explanation: 'Dùng “his” cho đồ vật thuộc về Nam.' },
        ],
        audio: [
          { text: 'This is my sister. Her name is Linh.', prompt: 'Tên của chị/em gái là gì?', answer: 'Linh', wrong: ['Lan', 'Mai'] },
          { text: 'Peter has a dog. His dog is small.', prompt: 'Con chó thuộc về ai?', answer: 'Peter', wrong: ['Linh', 'Mai'] },
        ],
      },
    ],
  },
  {
    title: 'Số đếm và thời gian',
    lessons: [
      {
        title: 'Các số từ một đến hai mươi',
        words: [['one', 'một'], ['two', 'hai'], ['three', 'ba'], ['ten', 'mười']],
        grammar: {
          prompt: 'Chọn câu đúng.',
          choices: ['I have two books.', 'I have two book.', 'I has two books.'],
          answer: 'I have two books.',
          explanation: 'Danh từ đếm được thường thêm “s” ở số nhiều; “I” đi với “have”.',
        },
        blanks: [
          { sentence: 'One plus two is ___.', answer: 'three', wrong: ['ten', 'two'], explanation: 'Một cộng hai bằng ba: “one plus two is three”.' },
          { sentence: 'I have ___ fingers on two hands.', answer: 'ten', wrong: ['one', 'three'], explanation: 'Hai bàn tay có tổng cộng mười ngón tay.' },
        ],
        audio: [
          { text: 'I have three red apples.', prompt: 'Người nói có bao nhiêu quả táo?', answer: 'Three', wrong: ['Two', 'Ten'] },
          { text: 'There are ten students in the room.', prompt: 'Có bao nhiêu học sinh?', answer: 'Ten', wrong: ['One', 'Three'] },
        ],
      },
      {
        title: 'Ngày trong tuần',
        words: [['Monday', 'thứ Hai'], ['Tuesday', 'thứ Ba'], ['today', 'hôm nay'], ['tomorrow', 'ngày mai']],
        grammar: {
          prompt: 'Nếu hôm nay là Monday, ngày mai là ngày nào?',
          choices: ['Tuesday', 'Friday', 'Sunday'],
          answer: 'Tuesday',
          explanation: 'Tuesday là ngày ngay sau Monday.',
        },
        blanks: [
          { sentence: 'I go to school on ___. It is the first school day.', answer: 'Monday', wrong: ['Sunday', 'Saturday'], explanation: 'Monday thường là ngày đầu tiên của tuần học.' },
          { sentence: 'I am busy today. I can visit you ___.', answer: 'tomorrow', wrong: ['yesterday', 'Monday'], explanation: '“Tomorrow” là ngày tiếp theo sau hôm nay.' },
        ],
        audio: [
          { text: 'Today is Monday. Tomorrow is Tuesday.', prompt: 'Ngày mai là thứ mấy?', answer: 'Tuesday', wrong: ['Monday', 'Sunday'] },
          { text: 'I have an English class on Tuesday.', prompt: 'Lớp tiếng Anh vào thứ mấy?', answer: 'Tuesday', wrong: ['Monday', 'Friday'] },
        ],
      },
      {
        title: 'Hỏi và nói giờ',
        words: [['o’clock', 'đúng giờ'], ['half past', 'rưỡi'], ['quarter past', 'mười lăm phút qua'], ['quarter to', 'kém mười lăm phút']],
        grammar: {
          prompt: '“Half past three” là mấy giờ?',
          choices: ['3:30', '3:15', '2:45'],
          answer: '3:30',
          explanation: '“Half past” diễn tả hơn giờ đó ba mươi phút.',
        },
        blanks: [
          { sentence: 'The class starts at nine ___.', answer: 'o’clock', wrong: ['half past', 'quarter to'], explanation: '“Nine o’clock” là đúng 9 giờ.' },
          { sentence: 'It is a ___. The time is 4:15.', answer: 'quarter past four', wrong: ['half past four', 'quarter to four'], explanation: '4:15 là mười lăm phút qua bốn, “quarter past four”.' },
        ],
        audio: [
          { text: 'It is half past six.', prompt: 'Mấy giờ là lúc này?', answer: '6:30', wrong: ['6:15', '5:30'] },
          { text: 'The train leaves at eight o’clock.', prompt: 'Tàu rời đi lúc nào?', answer: '8:00', wrong: ['8:30', '7:45'] },
        ],
      },
    ],
  },
  {
    title: 'Đồ ăn thức uống',
    lessons: [
      {
        title: 'Tên các món ăn',
        words: [['apple', 'quả táo'], ['bread', 'bánh mì'], ['rice', 'cơm'], ['egg', 'trứng']],
        grammar: {
          prompt: 'Chọn câu đúng.',
          choices: ['I eat an apple.', 'I eat a apple.', 'I eats an apple.'],
          answer: 'I eat an apple.',
          explanation: 'Dùng “an” trước danh từ số ít bắt đầu bằng âm nguyên âm như “apple”.',
        },
        blanks: [
          { sentence: 'I eat rice with an ___.', answer: 'egg', wrong: ['apple', 'bread'], explanation: '“Egg” có nghĩa là “trứng”.' },
          { sentence: 'I have a sandwich with ___.', answer: 'bread', wrong: ['rice', 'egg'], explanation: 'Bánh mì trong tiếng Anh là “bread”.' },
        ],
        audio: [
          { text: 'I would like an apple, please.', prompt: 'Người nói muốn ăn gì?', answer: 'Apple', wrong: ['Rice', 'Egg'] },
          { text: 'We have bread and eggs for breakfast.', prompt: 'Bữa sáng có món nào?', answer: 'Bread and eggs', wrong: ['Rice and tea', 'Apples and milk'] },
        ],
      },
      {
        title: 'Đồ uống hằng ngày',
        words: [['water', 'nước'], ['milk', 'sữa'], ['tea', 'trà'], ['coffee', 'cà phê']],
        grammar: {
          prompt: 'Chọn câu đúng khi gọi một cốc trà.',
          choices: ['I would like a cup of tea.', 'I would like a tea cup.', 'I likes cup tea.'],
          answer: 'I would like a cup of tea.',
          explanation: 'Cấu trúc lịch sự là “I would like a cup of + đồ uống”.',
        },
        blanks: [
          { sentence: 'Please drink some ___. It is good for you.', answer: 'water', wrong: ['coffee', 'tea'], explanation: '“Water” là nước lọc.' },
          { sentence: 'My coffee is hot. I want some ___.', answer: 'milk', wrong: ['water', 'tea'], explanation: 'Sữa trong tiếng Anh là “milk”.' },
        ],
        audio: [
          { text: 'I drink a glass of water after a run.', prompt: 'Người nói uống gì?', answer: 'Water', wrong: ['Coffee', 'Milk'] },
          { text: 'My father drinks coffee every morning.', prompt: 'Bố uống gì vào buổi sáng?', answer: 'Coffee', wrong: ['Tea', 'Water'] },
        ],
      },
      {
        title: 'Gọi món lịch sự',
        words: [['menu', 'thực đơn'], ['I’d like', 'tôi muốn'], ['please', 'làm ơn'], ['bill', 'hóa đơn']],
        grammar: {
          prompt: 'Chọn cách gọi món lịch sự.',
          choices: ['I’d like some soup, please.', 'Give soup now.', 'I want soup you.'],
          answer: 'I’d like some soup, please.',
          explanation: '“I’d like …, please” là cách gọi món lịch sự.',
        },
        blanks: [
          { sentence: 'Can I see the ___, please?', answer: 'menu', wrong: ['bill', 'kitchen'], explanation: 'Bạn xem “menu” để chọn món ăn.' },
          { sentence: 'Could I have the ___, please? I am ready to pay.', answer: 'bill', wrong: ['menu', 'table'], explanation: '“Bill” là hóa đơn cần thanh toán.' },
        ],
        audio: [
          { text: 'I’d like a sandwich and a glass of water, please.', prompt: 'Người nói gọi món gì?', answer: 'A sandwich and water', wrong: ['Soup and coffee', 'Rice and milk'] },
          { text: 'Could we have the bill, please?', prompt: 'Người nói muốn nhận gì?', answer: 'The bill', wrong: ['The menu', 'A drink'] },
        ],
      },
    ],
  },
  {
    title: 'Nghề nghiệp',
    lessons: [
      {
        title: 'Tên nghề nghiệp',
        words: [['teacher', 'giáo viên'], ['doctor', 'bác sĩ'], ['driver', 'tài xế'], ['cook', 'đầu bếp']],
        grammar: {
          prompt: 'Ai thường dạy học sinh?',
          choices: ['A teacher', 'A driver', 'A cook'],
          answer: 'A teacher',
          explanation: '“Teacher” có nghĩa là giáo viên, người dạy học.',
        },
        blanks: [
          { sentence: 'A ___ helps sick people.', answer: 'doctor', wrong: ['driver', 'teacher'], explanation: 'Bác sĩ khám và giúp người bệnh.' },
          { sentence: 'A ___ makes food in a restaurant.', answer: 'cook', wrong: ['doctor', 'driver'], explanation: '“Cook” là đầu bếp, người nấu ăn.' },
        ],
        audio: [
          { text: 'My sister is a doctor. She works at a hospital.', prompt: 'Chị/em gái của người nói làm nghề gì?', answer: 'Doctor', wrong: ['Teacher', 'Cook'] },
          { text: 'The driver takes people to the station.', prompt: 'Ai đưa mọi người đến nhà ga?', answer: 'The driver', wrong: ['The cook', 'The teacher'] },
        ],
      },
      {
        title: 'Nơi làm việc',
        words: [['school', 'trường học'], ['hospital', 'bệnh viện'], ['office', 'văn phòng'], ['restaurant', 'nhà hàng']],
        grammar: {
          prompt: 'Bác sĩ thường làm việc ở đâu?',
          choices: ['At a hospital', 'At a school', 'At a station'],
          answer: 'At a hospital',
          explanation: 'Bác sĩ thường làm việc tại bệnh viện: “at a hospital”.',
        },
        blanks: [
          { sentence: 'A teacher works at a ___.', answer: 'school', wrong: ['hospital', 'restaurant'], explanation: 'Giáo viên thường làm việc ở trường học.' },
          { sentence: 'We eat dinner at a ___.', answer: 'restaurant', wrong: ['office', 'hospital'], explanation: '“Restaurant” là nhà hàng.' },
        ],
        audio: [
          { text: 'My father works in an office in the city.', prompt: 'Bố làm việc ở đâu?', answer: 'An office', wrong: ['A school', 'A restaurant'] },
          { text: 'The doctor works at the hospital today.', prompt: 'Bác sĩ làm việc ở đâu?', answer: 'The hospital', wrong: ['The station', 'The school'] },
        ],
      },
      {
        title: 'Công việc hằng ngày',
        words: [['work', 'làm việc'], ['teach', 'dạy'], ['help', 'giúp đỡ'], ['start', 'bắt đầu']],
        grammar: {
          prompt: 'Chọn câu đúng về công việc của một giáo viên.',
          choices: ['A teacher teaches students.', 'A teacher teach students.', 'A teacher teaching students.'],
          answer: 'A teacher teaches students.',
          explanation: 'Ở thì hiện tại đơn, động từ thêm “-es” với chủ ngữ số ít “a teacher”.',
        },
        blanks: [
          { sentence: 'I ___ at seven every morning.', answer: 'start work', wrong: ['works start', 'starting work'], explanation: 'Dùng “start work” để nói bắt đầu làm việc.' },
          { sentence: 'Nurses ___ sick people at a hospital.', answer: 'help', wrong: ['helps', 'helping'], explanation: 'Chủ ngữ số nhiều “nurses” đi với động từ nguyên mẫu “help”.' },
        ],
        audio: [
          { text: 'I start work at eight and help my team.', prompt: 'Mấy giờ người nói bắt đầu làm việc?', answer: 'Eight', wrong: ['Seven', 'Nine'] },
          { text: 'Teachers teach children at school.', prompt: 'Giáo viên làm gì?', answer: 'Teach children', wrong: ['Drive a bus', 'Cook dinner'] },
        ],
      },
    ],
  },
  {
    title: 'Du lịch',
    lessons: [
      {
        title: 'Phương tiện đi lại',
        words: [['bus', 'xe buýt'], ['train', 'tàu hỏa'], ['taxi', 'xe taxi'], ['bicycle', 'xe đạp']],
        grammar: {
          prompt: 'Chọn câu đúng.',
          choices: ['I go to work by bus.', 'I go to work by a bus.', 'I goes to work bus.'],
          answer: 'I go to work by bus.',
          explanation: 'Dùng “by + phương tiện” để nói cách di chuyển.',
        },
        blanks: [
          { sentence: 'We take the ___ to another city.', answer: 'train', wrong: ['bicycle', 'taxi'], explanation: 'Tàu hỏa có thể đưa bạn đến thành phố khác.' },
          { sentence: 'I ride my ___ to school.', answer: 'bicycle', wrong: ['train', 'bus'], explanation: '“Ride a bicycle” nghĩa là đi xe đạp.' },
        ],
        audio: [
          { text: 'The train leaves at ten from platform two.', prompt: 'Tàu khởi hành lúc mấy giờ?', answer: 'Ten', wrong: ['Two', 'Twelve'] },
          { text: 'I take a taxi to the airport.', prompt: 'Người nói đi đến sân bay bằng gì?', answer: 'Taxi', wrong: ['Bus', 'Bicycle'] },
        ],
      },
      {
        title: 'Hỏi đường',
        words: [['left', 'bên trái'], ['right', 'bên phải'], ['straight', 'đi thẳng'], ['station', 'nhà ga']],
        grammar: {
          prompt: 'Bạn muốn ai đó tiếp tục đi thẳng. Hãy chọn chỉ dẫn đúng.',
          choices: ['Go straight.', 'Turn left.', 'Turn right.'],
          answer: 'Go straight.',
          explanation: '“Go straight” có nghĩa là đi thẳng.',
        },
        blanks: [
          { sentence: 'Turn ___ at the next street. The bank is on that side.', answer: 'left', wrong: ['straight', 'right'], explanation: '“Turn left” nghĩa là rẽ trái.' },
          { sentence: 'The train leaves from the ___.', answer: 'station', wrong: ['kitchen', 'office'], explanation: 'Tàu hỏa khởi hành từ nhà ga: “station”.' },
        ],
        audio: [
          { text: 'Go straight and turn right at the traffic lights.', prompt: 'Bạn cần rẽ về phía nào?', answer: 'Right', wrong: ['Left', 'Back'] },
          { text: 'The station is on your left.', prompt: 'Nhà ga ở phía nào?', answer: 'Left', wrong: ['Right', 'Straight ahead'] },
        ],
      },
      {
        title: 'Ở khách sạn',
        words: [['passport', 'hộ chiếu'], ['ticket', 'vé'], ['room', 'phòng'], ['luggage', 'hành lý']],
        grammar: {
          prompt: 'Chọn câu đúng khi nhận phòng khách sạn.',
          choices: ['I have a room reservation.', 'I have a room reserving.', 'I has room reservation.'],
          answer: 'I have a room reservation.',
          explanation: '“I have a room reservation” nghĩa là tôi đã đặt phòng.',
        },
        blanks: [
          { sentence: 'Please show your ___ at the airport.', answer: 'passport', wrong: ['luggage', 'room'], explanation: 'Hộ chiếu tiếng Anh là “passport”.' },
          { sentence: 'My ___ is heavy. It has two bags inside.', answer: 'luggage', wrong: ['ticket', 'room'], explanation: '“Luggage” có nghĩa là hành lý.' },
        ],
        audio: [
          { text: 'Here is your room key. Room number twelve.', prompt: 'Số phòng là bao nhiêu?', answer: 'Twelve', wrong: ['Two', 'Twenty'] },
          { text: 'Please keep your passport and ticket with you.', prompt: 'Bạn nên giữ giấy tờ nào?', answer: 'Passport and ticket', wrong: ['Room and luggage', 'Map and menu'] },
        ],
      },
    ],
  },
];

const achievements = [
  ['first_lesson', 'Bước khởi đầu', 'Hoàn thành bài học đầu tiên'],
  ['streak_3', 'Kiên trì 3 ngày', 'Học liên tiếp 3 ngày'],
  ['streak_7', 'Một tuần bền bỉ', 'Học liên tiếp 7 ngày'],
  ['xp_100', 'Ngôi sao 100 XP', 'Tích lũy 100 XP'],
  ['unit_complete', 'Chinh phục một chủ đề', 'Hoàn thành tất cả bài học trong một unit'],
  ['streak_14', 'Hai tuần bền bỉ', 'Học liên tiếp 14 ngày'],
  ['perfect_lesson', 'Không sai câu nào', 'Hoàn thành một bài học không sai câu nào'],
  ['xp_500', 'Ngôi sao 500 XP', 'Tích lũy 500 XP'],
];

const learners = [
  { email: 'learner1@example.com', name: 'Nguyễn Minh Anh', xp: 320, streak: 12, hearts: 5, activeDaysAgo: 0, activityDays: [{ daysAgo: 0, xp: 20 }, { daysAgo: 1, xp: 15 }, { daysAgo: 2, xp: 10 }], lessons: 1, achievements: ['first_lesson', 'streak_7', 'xp_100'] },
  { email: 'learner2@example.com', name: 'Trần Gia Bảo', xp: 245, streak: 7, hearts: 4, activeDaysAgo: 0, activityDays: [{ daysAgo: 0, xp: 10 }, { daysAgo: 1, xp: 20 }], lessons: 2, achievements: ['first_lesson', 'streak_7', 'xp_100'] },
  { email: 'learner3@example.com', name: 'Lê Khánh Linh', xp: 180, streak: 5, hearts: 3, activeDaysAgo: 1, activityDays: [{ daysAgo: 1, xp: 10 }, { daysAgo: 2, xp: 5 }], lessons: 3, achievements: ['first_lesson', 'streak_3', 'xp_100'] },
  { email: 'learner4@example.com', name: 'Phạm Đức Huy', xp: 95, streak: 3, hearts: 5, activeDaysAgo: 0, activityDays: [{ daysAgo: 0, xp: 15 }], lessons: 1, achievements: ['first_lesson', 'streak_3'] },
  { email: 'learner5@example.com', name: 'Võ Thu Hà', xp: 60, streak: 2, hearts: 2, activeDaysAgo: 2, activityDays: [{ daysAgo: 2, xp: 10 }, { daysAgo: 3, xp: 5 }], lessons: 2, achievements: ['first_lesson'] },
];

function multipleChoice(questionText, correct, wrong, explanation) {
  const choices = [correct, ...wrong];
  return {
    questionText,
    type: 'multiple_choice',
    explanation,
    options: choices.map((option, index) => ({
      option_text: option,
      is_correct: index === 0,
      match_left: null,
      match_right: null,
    })),
  };
}

function fillBlank(sentence, answer, wrong, explanation) {
  return {
    questionText: `Hoàn thành câu: “${sentence}”`,
    type: 'fill_blank',
    explanation,
    options: [answer, ...wrong].map((option, index) => ({
      option_text: option,
      is_correct: index === 0,
      match_left: null,
      match_right: null,
    })),
  };
}

function matching(words, explanation) {
  return {
    questionText: 'Nối mỗi từ tiếng Anh với nghĩa tiếng Việt tương ứng.',
    type: 'matching',
    explanation,
    options: words.map(([left, right]) => ({
      option_text: `${left} => ${right}`,
      is_correct: false,
      match_left: left,
      match_right: right,
    })),
  };
}

function listening(item) {
  return {
    questionText: item.prompt,
    type: 'listening',
    audioText: item.text,
    explanation: item.explanation || `Trong câu nghe, đáp án phù hợp là “${item.answer}”.`,
    options: [item.answer, ...item.wrong].map((option, index) => ({
      option_text: option,
      is_correct: index === 0,
      match_left: null,
      match_right: null,
    })),
  };
}

function makeQuestions(lesson) {
  const [first, second, third, fourth] = lesson.words;
  return [
    multipleChoice(
      `Từ “${first[0]}” có nghĩa là gì?`,
      first[1],
      [second[1], third[1]],
      `“${first[0]}” có nghĩa là “${first[1]}”.`,
    ),
    multipleChoice(
      `Chọn từ tiếng Anh có nghĩa là “${second[1]}”.`,
      second[0],
      [first[0], fourth[0]],
      `“${second[0]}” có nghĩa là “${second[1]}”.`,
    ),
    multipleChoice(
      lesson.grammar.prompt,
      lesson.grammar.answer,
      lesson.grammar.choices.filter((choice) => choice !== lesson.grammar.answer),
      lesson.grammar.explanation,
    ),
    ...lesson.blanks.map((item) => fillBlank(
      item.sentence,
      item.answer,
      item.wrong,
      item.explanation,
    )),
    matching(lesson.words.slice(0, 3), 'Các cặp từ ở đây đều có nghĩa tương ứng như đã ghép.'),
    matching(lesson.words.slice(1, 4), 'Ghép từng từ với đúng nghĩa tiếng Việt của từ đó.'),
    ...lesson.audio.map(listening),
  ];
}

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} must be set for database seeding`);
  return value;
}

async function findOrCreateCourse(connection) {
  const [rows] = await connection.execute(
    'SELECT id FROM courses WHERE title = ? AND language_code = ? ORDER BY id LIMIT 1',
    [courseTitle, 'en'],
  );
  if (rows.length) return rows[0].id;
  const [result] = await connection.execute(
    `INSERT INTO courses (title, language_code, description, order_index, is_published)
     VALUES (?, 'en', ?, 1, TRUE)`,
    [courseTitle, 'Khóa học tiếng Anh trình độ A1-A2 dành cho người mới bắt đầu.'],
  );
  return result.insertId;
}

async function findOrCreateUnit(connection, courseId, unitTitle, orderIndex) {
  const [rows] = await connection.execute(
    'SELECT id FROM units WHERE course_id = ? AND title = ? ORDER BY id LIMIT 1',
    [courseId, unitTitle],
  );
  if (rows.length) return rows[0].id;
  const [result] = await connection.execute(
    `INSERT INTO units (course_id, title, order_index, is_published)
     VALUES (?, ?, ?, TRUE)`,
    [courseId, unitTitle, orderIndex],
  );
  return result.insertId;
}

async function findOrCreateLesson(connection, unitId, title, orderIndex) {
  const [rows] = await connection.execute(
    'SELECT id FROM lessons WHERE unit_id = ? AND title = ? ORDER BY id LIMIT 1',
    [unitId, title],
  );
  if (rows.length) return rows[0].id;
  const [result] = await connection.execute(
    `INSERT INTO lessons (unit_id, title, order_index, is_published)
     VALUES (?, ?, ?, TRUE)`,
    [unitId, title, orderIndex],
  );
  return result.insertId;
}

async function insertQuestionOptions(connection, questionId, options) {
  for (const [index, option] of options.entries()) {
    await connection.execute(
      `INSERT INTO question_options
         (question_id, option_text, is_correct, match_left, match_right, order_index)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        questionId,
        option.option_text,
        option.is_correct,
        option.match_left,
        option.match_right,
        index + 1,
      ],
    );
  }
}

async function seedLesson(connection, lessonId, lesson) {
  const questions = makeQuestions(lesson);
  for (const [index, question] of questions.entries()) {
    const orderIndex = index + 1;
    const [existing] = await connection.execute(
      'SELECT id FROM questions WHERE lesson_id = ? AND order_index = ? LIMIT 1',
      [lessonId, orderIndex],
    );
    let questionId;
    if (existing.length) {
      questionId = existing[0].id;
      const [optionRows] = await connection.execute(
        'SELECT id FROM question_options WHERE question_id = ? LIMIT 1',
        [questionId],
      );
      if (optionRows.length) continue;
    } else {
      const [result] = await connection.execute(
        `INSERT INTO questions
           (lesson_id, question_text, \`type\`, explanation, audio_text, order_index)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          lessonId,
          question.questionText,
          question.type,
          question.explanation,
          question.audioText || null,
          orderIndex,
        ],
      );
      questionId = result.insertId;
    }
    await insertQuestionOptions(connection, questionId, question.options);
  }
}

async function seedLearners(connection, lessonIds) {
  const password = requiredEnv('SEED_LEARNER_PASSWORD');
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('SEED_LEARNER_PASSWORD must be between 8 and 72 bytes');
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const [progressColumns] = await connection.execute(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_progress'`,
  );
  const progressColumnNames = new Set(progressColumns.map((row) => row.COLUMN_NAME));

  const [achievementRows] = await connection.execute('SELECT id, name FROM achievements');
  const achievementIds = new Map(achievementRows.map((row) => [row.name, row.id]));

  for (const learner of learners) {
    const [userRows] = await connection.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [learner.email]);
    let userId;
    if (userRows.length) {
      userId = userRows[0].id;
    } else {
      const [result] = await connection.execute(
        `INSERT INTO users (email, password_hash, display_name)
         VALUES (?, ?, ?)`,
        [learner.email, passwordHash, learner.name],
      );
      userId = result.insertId;
    }

    await connection.execute(
      `INSERT IGNORE INTO user_stats (user_id, xp, streak, hearts)
       VALUES (?, ?, ?, ?)`,
      [userId, learner.xp, learner.streak, learner.hearts],
    );
    for (const activity of learner.activityDays) {
      const activityDate = new Date();
      activityDate.setHours(0, 0, 0, 0);
      activityDate.setDate(activityDate.getDate() - activity.daysAgo);
      const date = [
        activityDate.getFullYear(),
        String(activityDate.getMonth() + 1).padStart(2, '0'),
        String(activityDate.getDate()).padStart(2, '0'),
      ].join('-');
      await connection.execute(
        `INSERT IGNORE INTO user_daily_activity (user_id, activity_date, xp_earned, lessons_completed)
         VALUES (?, ?, ?, ?)`,
        [userId, date, activity.xp, activity.xp > 0 ? 1 : 0],
      );
    }
    const [seedXpRows] = await connection.execute(
      `SELECT id FROM xp_history WHERE user_id = ? AND source = 'seed-data' LIMIT 1`,
      [userId],
    );
    if (!seedXpRows.length) {
      await connection.execute(
        `INSERT INTO xp_history (user_id, xp, source) VALUES (?, ?, 'seed-data')`,
        [userId, learner.xp],
      );
    }

    const progressColumnsToInsert = ['user_id', 'lesson_id', 'score', 'completed_at'];
    const progressValues = [];
    if (progressColumnNames.has('attempt_count')) {
      progressColumnsToInsert.push('attempt_count');
    }
    if (progressColumnNames.has('is_completed')) {
      progressColumnsToInsert.push('is_completed');
    }
    for (let index = 0; index < learner.lessons; index += 1) {
      const lessonId = lessonIds[index];
      if (!lessonId) continue;
      const values = [userId, lessonId, 80 + (index * 5), new Date(Date.now() - index * 86400000)];
      if (progressColumnNames.has('attempt_count')) values.push(1);
      if (progressColumnNames.has('is_completed')) values.push(true);
      progressValues.push(values);
    }
    for (const values of progressValues) {
      const placeholders = progressColumnsToInsert.map(() => '?').join(', ');
      await connection.execute(
        `INSERT IGNORE INTO user_progress (${progressColumnsToInsert.map((column) => `\`${column}\``).join(', ')})
         VALUES (${placeholders})`,
        values,
      );
    }

    for (const achievementName of learner.achievements) {
      const achievementId = achievementIds.get(achievementName);
      if (achievementId) {
        await connection.execute(
          'INSERT IGNORE INTO user_achievements (user_id, achievement_id) VALUES (?, ?)',
          [userId, achievementId],
        );
      }
    }
  }

  const [lastActivityColumn] = await connection.execute(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_stats' AND COLUMN_NAME = 'last_activity_date'`,
  );
  if (lastActivityColumn.length) {
    await connection.execute(
      `UPDATE user_stats
       JOIN users ON users.id = user_stats.user_id
       SET user_stats.last_activity_date = DATE_SUB(CURRENT_DATE, INTERVAL
         CASE users.email
           WHEN 'learner3@example.com' THEN 1
           WHEN 'learner5@example.com' THEN 2
           ELSE 0
         END DAY)
       WHERE users.email IN (${learners.map(() => '?').join(',')})
         AND user_stats.last_activity_date IS NULL`,
      learners.map((learner) => learner.email),
    );
  }
}

async function seed() {
  const pool = mysql.createPool({
    host: requiredEnv('DB_HOST'),
    port: Number(requiredEnv('DB_PORT')),
    database: requiredEnv('DB_NAME'),
    user: requiredEnv('DB_USER'),
    password: requiredEnv('DB_PASSWORD'),
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: true,
    waitForConnections: true,
    connectionLimit: 2,
    connectTimeout: 10000,
  });
  const connection = await pool.getConnection();
  try {
    await connection.query('SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci');
    const [achievementColumns] = await connection.execute(
      `SELECT COLUMN_NAME FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'achievements'`,
    );
    if (!achievementColumns.some((column) => column.COLUMN_NAME === 'title')) {
      await connection.query('ALTER TABLE achievements ADD COLUMN title VARCHAR(100) NULL AFTER name');
    }
    await connection.beginTransaction();
    const courseId = await findOrCreateCourse(connection);
    const lessonIdsByUnit = [];
    for (const [unitIndex, unit] of units.entries()) {
      const unitId = await findOrCreateUnit(connection, courseId, unit.title, unitIndex + 1);
      const unitLessonIds = [];
      for (const [lessonIndex, lesson] of unit.lessons.entries()) {
        const lessonId = await findOrCreateLesson(connection, unitId, lesson.title, lessonIndex + 1);
        unitLessonIds.push(lessonId);
        await seedLesson(connection, lessonId, lesson);
      }
      lessonIdsByUnit.push(unitLessonIds);
    }

    for (const [name, title, description] of achievements) {
      await connection.execute(
        `INSERT INTO achievements (name, title, description) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description)`,
        [name, title, description],
      );
    }

    const lessonIds = lessonIdsByUnit.flat();
    await seedLearners(connection, lessonIds);
    await connection.commit();
    const questionCount = units.reduce((total, unit) => (
      total + unit.lessons.reduce((subtotal, lesson) => subtotal + makeQuestions(lesson).length, 0)
    ), 0);
    console.log(`Seed complete: 1 course, 6 units, 18 lessons, ${questionCount} questions, 8 achievements, 5 learners.`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

seed().catch((error) => {
  console.error('Database seed failed:', error);
  process.exitCode = 1;
});
