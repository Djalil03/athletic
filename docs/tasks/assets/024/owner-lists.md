# 024 — списки на проверку владельцу

Источник: free-exercise-db @ `f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5`, 876 упражнений.

## 1. Наши упражнения ↔ набор (I1)

Нашим добавляются `source_ref`, картинки, категория, уровень и инструкция, если её не было. Названия, движения, вес тела и `repTolerance` — наши.

| Наше (slug)           | В наборе                             | Оборудование набора | Мышцы набора |
| --------------------- | ------------------------------------ | ------------------- | ------------ |
| weighted-pull-up      | Weighted Pull Ups                    | other               | lats         |
| weighted-dip          | Dips - Triceps Version               | body only           | triceps      |
| bench-press           | Barbell Bench Press - Medium Grip    | barbell             | chest        |
| back-squat            | Barbell Squat                        | barbell             | quadriceps   |
| leg-press             | Leg Press                            | machine             | quadriceps   |
| bulgarian-split-squat | Split Squat with Dumbbells           | dumbbell            | quadriceps   |
| walking-lunge         | Dumbbell Lunges                      | dumbbell            | quadriceps   |
| leg-extension         | Leg Extensions                       | machine             | quadriceps   |
| leg-curl              | Lying Leg Curls                      | machine             | hamstrings   |
| standing-calf-raise   | Standing Calf Raises                 | machine             | calves       |
| barbell-curl          | Barbell Curl                         | barbell             | biceps       |
| hammer-curl           | Hammer Curls                         | dumbbell            | biceps       |
| wrist-curl            | Seated Palm-Up Barbell Wrist Curl    | barbell             | forearms     |
| reverse-wrist-curl    | Seated Palms-Down Barbell Wrist Curl | barbell             | forearms     |

Без пары в наборе: `gripper`, `cable-side-pressure`, `cable-pronation`, `cable-supination`, `wrist-radial-deviation`, `wrist-ulnar-deviation` (армрестлинг).

## 2. Мышцы «по движению» — плечи и предплечья (I2)

| Правило                                                             | Случаев |
| ------------------------------------------------------------------- | ------- |
| forearms → brachioradialis (hammer / reverse curl)                  | 11      |
| forearms → forearm-extensors (palms down / supination)              | 5       |
| forearms → forearm-flexors (wrist curl, grip or holding the weight) | 101     |
| shoulders → front-delts (a press or a front raise)                  | 205     |
| shoulders → rear-delts (a pull)                                     | 98      |
| shoulders → rear-delts (rear / reverse fly / face pull)             | 19      |
| shoulders → side-delts (lateral raise / upright row)                | 19      |

### Основные

| Упражнение                                                 | По-русски                                                           | Было      | Стало             | Почему                                 |
| ---------------------------------------------------------- | ------------------------------------------------------------------- | --------- | ----------------- | -------------------------------------- |
| Alternating Cable Shoulder Press                           | Попеременный жим вверх в кроссовере                                 | shoulders | front-delts       | a press or a front raise               |
| Alternating Deltoid Raise                                  | Попеременные подъёмы гантелей перед собой и в стороны               | shoulders | side-delts        | lateral raise / upright row            |
| Alternating Kettlebell Press                               | Попеременный жим гирь стоя                                          | shoulders | front-delts       | a press or a front raise               |
| Anti-Gravity Press                                         | Жим штанги вперёд лёжа грудью на наклонной скамье                   | shoulders | front-delts       | a press or a front raise               |
| Arm Circles                                                | Вращения руками                                                     | shoulders | front-delts       | a press or a front raise               |
| Arnold Dumbbell Press                                      | Жим Арнольда                                                        | shoulders | front-delts       | a press or a front raise               |
| Back Flyes - With Bands                                    | Обратные разведения с резиной стоя                                  | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Backward Medicine Ball Throw                               | Бросок медбола назад через голову                                   | shoulders | front-delts       | a press or a front raise               |
| Band Pull Apart                                            | Разведение резины перед грудью                                      | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Barbell Incline Shoulder Raise                             | Протракция лопаток со штангой на наклонной скамье                   | shoulders | front-delts       | a press or a front raise               |
| Barbell Rear Delt Row                                      | Тяга штанги в наклоне на задние дельты                              | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Barbell Shoulder Press                                     | Жим штанги сидя                                                     | shoulders | front-delts       | a press or a front raise               |
| Battling Ropes                                             | Боевые канаты                                                       | shoulders | front-delts       | a press or a front raise               |
| Bent Over Dumbbell Rear Delt Raise With Head On Bench      | Махи гантелями в наклоне с упором лбом в скамью                     | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Bent Over Low-Pulley Side Lateral                          | Мах одной рукой в наклоне на нижнем блоке                           | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Bottoms-Up Clean From The Hang Position                    | Взятие гири дном вверх из виса                                      | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Bradford/Rocky Presses                                     | Жим Брэдфорда (Рокки)                                               | shoulders | front-delts       | a press or a front raise               |
| Cable Internal Rotation                                    | Внутренняя ротация плеча на блоке                                   | shoulders | rear-delts        | a pull                                 |
| Cable Rear Delt Fly                                        | Обратные разведения в кроссовере                                    | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Cable Rope Rear-Delt Rows                                  | Тяга каната к верху груди на задние дельты                          | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Cable Seated Lateral Raise                                 | Разведения в стороны в наклоне сидя на нижних блоках                | shoulders | side-delts        | lateral raise / upright row            |
| Cable Shoulder Press                                       | Жим вверх стоя в кроссовере                                         | shoulders | front-delts       | a press or a front raise               |
| Cable Wrist Curl                                           | Сгибания запястий на нижнем блоке                                   | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Car Drivers                                                | Руль с блином                                                       | shoulders | front-delts       | a press or a front raise               |
| Chair Upper Body Stretch                                   | Растяжка верха тела на стуле                                        | shoulders | front-delts       | a press or a front raise               |
| Circus Bell                                                | Цирковая гантель                                                    | shoulders | front-delts       | a press or a front raise               |
| Clean and Jerk                                             | Толчок                                                              | shoulders | front-delts       | a press or a front raise               |
| Clean and Press                                            | Взятие на грудь и жим стоя                                          | shoulders | front-delts       | a press or a front raise               |
| Crucifix                                                   | Распятие (удержание веса в стороны)                                 | shoulders | front-delts       | a press or a front raise               |
| Cuban Press                                                | Кубинский жим                                                       | shoulders | front-delts       | a press or a front raise               |
| Double Kettlebell Jerk                                     | Толчок двух гирь                                                    | shoulders | front-delts       | a press or a front raise               |
| Double Kettlebell Push Press                               | Швунг двух гирь                                                     | shoulders | front-delts       | a press or a front raise               |
| Double Kettlebell Snatch                                   | Рывок двух гирь                                                     | shoulders | rear-delts        | a pull                                 |
| Dumbbell Incline Shoulder Raise                            | Протяжка плеч вверх с гантелями на наклонной скамье                 | shoulders | front-delts       | a press or a front raise               |
| Dumbbell Lying One-Arm Rear Lateral Raise                  | Махи гантелью одной рукой на заднюю дельту лёжа на наклонной скамье | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Dumbbell Lying Pronation                                   | Наружная ротация плеча с гантелью лёжа на животе                    | shoulders | rear-delts        | a pull                                 |
| Dumbbell Lying Rear Lateral Raise                          | Махи гантелями на заднюю дельту лёжа на наклонной скамье            | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Dumbbell Lying Supination                                  | Наружная ротация плеча с гантелью лёжа на боку                      | shoulders | rear-delts        | a pull                                 |
| Dumbbell One-Arm Shoulder Press                            | Жим гантели одной рукой                                             | shoulders | front-delts       | a press or a front raise               |
| Dumbbell One-Arm Upright Row                               | Тяга гантели к подбородку одной рукой                               | shoulders | side-delts        | lateral raise / upright row            |
| Dumbbell Raise                                             | Подъём гантелей через стороны к подбородку                          | shoulders | rear-delts        | a pull                                 |
| Dumbbell Scaption                                          | Подъёмы гантелей в плоскости лопатки (скапшн)                       | shoulders | side-delts        | lateral raise / upright row            |
| Dumbbell Shoulder Press                                    | Жим гантелей сидя                                                   | shoulders | front-delts       | a press or a front raise               |
| Elbow Circles                                              | Круговые вращения локтями                                           | shoulders | rear-delts        | a pull                                 |
| External Rotation                                          | Наружная ротация плеча с гантелью лёжа на боку                      | shoulders | rear-delts        | rear / reverse fly / face pull         |
| External Rotation with Band                                | Наружная ротация плеча с резиной                                    | shoulders | rear-delts        | rear / reverse fly / face pull         |
| External Rotation with Cable                               | Наружная ротация плеча на блоке                                     | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Face Pull                                                  | Тяга каната к лицу                                                  | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Farmer's Walk                                              | Прогулка фермера                                                    | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Finger Curls                                               | Сгибания пальцев со штангой                                         | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Front Cable Raise                                          | Подъём руки перед собой на нижнем блоке                             | shoulders | front-delts       | a press or a front raise               |
| Front Dumbbell Raise                                       | Подъёмы гантелей перед собой поочерёдно                             | shoulders | front-delts       | a press or a front raise               |
| Front Incline Dumbbell Raise                               | Подъёмы гантелей перед собой на наклонной скамье                    | shoulders | front-delts       | a press or a front raise               |
| Front Plate Raise                                          | Подъём блина перед собой                                            | shoulders | front-delts       | a press or a front raise               |
| Front Two-Dumbbell Raise                                   | Подъёмы двух гантелей перед собой                                   | shoulders | front-delts       | a press or a front raise               |
| Handstand Push-Ups                                         | Отжимания в стойке на руках                                         | shoulders | front-delts       | a press or a front raise               |
| Internal Rotation with Band                                | Внутренняя ротация плеча с резиной                                  | shoulders | front-delts       | a press or a front raise               |
| Iron Cross                                                 | «Железный крест» с гантелями                                        | shoulders | side-delts        | lateral raise / upright row            |
| Jerk Balance                                               | Баланс в толчке                                                     | shoulders | front-delts       | a press or a front raise               |
| Kettlebell Arnold Press                                    | Жим Арнольда с гирей                                                | shoulders | front-delts       | a press or a front raise               |
| Kettlebell Halo                                            | Гало с гирей                                                        | shoulders | front-delts       | a press or a front raise               |
| Kettlebell Halo with Overhead Extension                    | Гало с гирей и разгибанием над головой                              | shoulders | front-delts       | a press or a front raise               |
| Kettlebell Pirate Ships                                    | «Пиратский корабль» с гирей                                         | shoulders | front-delts       | a press or a front raise               |
| Kettlebell Seated Press                                    | Жим гири сидя на полу                                               | shoulders | front-delts       | a press or a front raise               |
| Kettlebell Seesaw Press                                    | Попеременный жим двух гирь                                          | shoulders | front-delts       | a press or a front raise               |
| Kettlebell Thruster                                        | Трастер с гирями                                                    | shoulders | front-delts       | a press or a front raise               |
| Kettlebell Turkish Get-Up (Lunge style)                    | Турецкий подъём с гирей через выпад                                 | shoulders | front-delts       | a press or a front raise               |
| Kettlebell Turkish Get-Up (Squat style)                    | Турецкий подъём с гирей через присед                                | shoulders | front-delts       | a press or a front raise               |
| Kneeling Arm Drill                                         | Работа рук в беге стоя на колене                                    | shoulders | rear-delts        | a pull                                 |
| Kneeling Forearm Stretch                                   | Растяжка предплечий стоя на коленях                                 | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Landmine Linear Jammer                                     | Линейный джаммер с грифом в лендмайне                               | shoulders | front-delts       | a press or a front raise               |
| Lateral Raise - With Bands                                 | Махи в стороны с резиной                                            | shoulders | side-delts        | lateral raise / upright row            |
| Leverage Shoulder Press                                    | Жим вверх в рычажном тренажёре                                      | shoulders | front-delts       | a press or a front raise               |
| Log Lift                                                   | Подъём бревна                                                       | shoulders | front-delts       | a press or a front raise               |
| Low Pulley Row To Neck                                     | Тяга нижнего блока к шее сидя                                       | shoulders | rear-delts        | a pull                                 |
| Lying One-Arm Lateral Raise                                | Мах гантелью в сторону одной рукой лёжа на животе                   | shoulders | side-delts        | lateral raise / upright row            |
| Lying Rear Delt Raise                                      | Разведения гантелей лёжа на животе на заднюю дельту                 | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Machine Shoulder (Military) Press                          | Жим от плеч в тренажёре                                             | shoulders | front-delts       | a press or a front raise               |
| Medicine Ball Scoop Throw                                  | Бросок медбола назад через голову                                   | shoulders | front-delts       | a press or a front raise               |
| One-Arm Incline Lateral Raise                              | Махи гантелью в сторону лёжа боком на наклонной скамье              | shoulders | side-delts        | lateral raise / upright row            |
| One-Arm Kettlebell Clean and Jerk                          | Толчок гири одной рукой по длинному циклу                           | shoulders | front-delts       | a press or a front raise               |
| One-Arm Kettlebell Jerk                                    | Толчок гири одной рукой                                             | shoulders | front-delts       | a press or a front raise               |
| One-Arm Kettlebell Military Press To The Side              | Армейский жим гири одной рукой в сторону                            | shoulders | front-delts       | a press or a front raise               |
| One-Arm Kettlebell Para Press                              | Жим гири одной рукой с локтем в сторону (пара-жим)                  | shoulders | front-delts       | a press or a front raise               |
| One-Arm Kettlebell Push Press                              | Жимовой швунг гири одной рукой                                      | shoulders | front-delts       | a press or a front raise               |
| One-Arm Kettlebell Snatch                                  | Рывок гири одной рукой                                              | shoulders | rear-delts        | a pull                                 |
| One-Arm Kettlebell Split Jerk                              | Толчок гири одной рукой в ножницы                                   | shoulders | front-delts       | a press or a front raise               |
| One-Arm Kettlebell Split Snatch                            | Рывок гири одной рукой в ножницы                                    | shoulders | rear-delts        | a pull                                 |
| One-Arm Side Laterals                                      | Махи гантелью в сторону одной рукой                                 | shoulders | side-delts        | lateral raise / upright row            |
| Palms-Down Dumbbell Wrist Curl Over A Bench                | Сгибания кистей с гантелями хватом сверху на скамье                 | forearms  | forearm-extensors | palms down / supination                |
| Palms-Down Wrist Curl Over A Bench                         | Сгибания кистей со штангой хватом сверху на скамье                  | forearms  | forearm-extensors | palms down / supination                |
| Palms-Up Barbell Wrist Curl Over A Bench                   | Сгибания кистей со штангой хватом снизу на скамье                   | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Palms-Up Dumbbell Wrist Curl Over A Bench                  | Сгибания кистей с гантелями хватом снизу на скамье                  | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Plate Pinch                                                | Удержание блинов щипковым хватом                                    | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Power Partials                                             | Частичные махи гантелями в стороны                                  | shoulders | front-delts       | a press or a front raise               |
| Push Press                                                 | Жимовой швунг                                                       | shoulders | front-delts       | a press or a front raise               |
| Push Press - Behind the Neck                               | Жимовой швунг из-за головы                                          | shoulders | front-delts       | a press or a front raise               |
| Rack Delivery                                              | Перевод штанги на грудь из положения «пугало»                       | shoulders | rear-delts        | a pull                                 |
| Return Push from Stance                                    | Приём и возврат медбола из стойки                                   | shoulders | front-delts       | a press or a front raise               |
| Reverse Flyes                                              | Обратные разведения гантелей лёжа на наклонной скамье               | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Reverse Flyes With External Rotation                       | Обратные разведения гантелей с наружной ротацией                    | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Reverse Machine Flyes                                      | Обратные разведения в тренажёре                                     | shoulders | rear-delts        | a pull                                 |
| Rickshaw Carry                                             | Прогулка с рамой (рикша)                                            | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Round The World Shoulder Stretch                           | Растяжка плеч с палкой (выкруты)                                    | shoulders | front-delts       | a press or a front raise               |
| Seated Barbell Military Press                              | Жим штанги сидя                                                     | shoulders | front-delts       | a press or a front raise               |
| Seated Bent-Over Rear Delt Raise                           | Махи гантелями в наклоне сидя                                       | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Seated Cable Shoulder Press                                | Жим на блоках сидя                                                  | shoulders | front-delts       | a press or a front raise               |
| Seated Dumbbell Palms-Down Wrist Curl                      | Разгибания запястий с гантелями сидя                                | forearms  | forearm-extensors | palms down / supination                |
| Seated Dumbbell Palms-Up Wrist Curl                        | Сгибания запястий с гантелями сидя                                  | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Seated Dumbbell Press                                      | Жим гантелей сидя                                                   | shoulders | front-delts       | a press or a front raise               |
| Seated Front Deltoid                                       | Растяжка передних дельт сидя с партнёром                            | shoulders | front-delts       | a press or a front raise               |
| Seated One-Arm Dumbbell Palms-Down Wrist Curl              | Сгибания кисти с гантелью хватом сверху сидя, одной рукой           | forearms  | forearm-extensors | palms down / supination                |
| Seated One-Arm Dumbbell Palms-Up Wrist Curl                | Сгибания кисти с гантелью хватом снизу сидя, одной рукой            | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Seated Palm-Up Barbell Wrist Curl                          | Сгибания кисти со штангой хватом снизу сидя                         | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Seated Palms-Down Barbell Wrist Curl                       | Сгибания кисти со штангой хватом сверху сидя                        | forearms  | forearm-extensors | palms down / supination                |
| Seated Side Lateral Raise                                  | Махи гантелями в стороны сидя                                       | shoulders | side-delts        | lateral raise / upright row            |
| Seated Two-Arm Palms-Up Low-Pulley Wrist Curl              | Сгибания кисти на нижнем блоке хватом снизу сидя                    | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| See-Saw Press (Alternating Side Press)                     | Попеременный жим гантелей с наклоном в сторону («качели»)           | shoulders | front-delts       | a press or a front raise               |
| Shoulder Circles                                           | Вращения плечами                                                    | shoulders | rear-delts        | a pull                                 |
| Shoulder Press - With Bands                                | Жим резины над головой стоя                                         | shoulders | front-delts       | a press or a front raise               |
| Shoulder Raise                                             | Подъёмы плеч без веса                                               | shoulders | rear-delts        | a pull                                 |
| Shoulder Stretch                                           | Растяжка плеча                                                      | shoulders | rear-delts        | a pull                                 |
| Side Lateral Raise                                         | Махи гантелями в стороны                                            | shoulders | side-delts        | lateral raise / upright row            |
| Side Laterals to Front Raise                               | Подъёмы гантелей перед собой с разведением в стороны                | shoulders | side-delts        | lateral raise / upright row            |
| Side Wrist Pull                                            | Растяжка спины с вытяжением руки за запястье                        | shoulders | front-delts       | a press or a front raise               |
| Single-Arm Linear Jammer                                   | Жим штанги одной рукой в лэндмайне (джаммер)                        | shoulders | front-delts       | a press or a front raise               |
| Single Dumbbell Raise                                      | Подъём гантели перед собой двумя руками                             | shoulders | front-delts       | a press or a front raise               |
| Sled Overhead Backward Walk                                | Ходьба спиной вперёд с санями, руки над головой                     | shoulders | rear-delts        | a pull                                 |
| Sled Reverse Flye                                          | Обратные разведения с санями                                        | shoulders | rear-delts        | rear / reverse fly / face pull         |
| Smith Incline Shoulder Raise                               | Подъём плеч в Смите на наклонной скамье                             | shoulders | front-delts       | a press or a front raise               |
| Smith Machine One-Arm Upright Row                          | Тяга к подбородку одной рукой в Смите                               | shoulders | side-delts        | lateral raise / upright row            |
| Smith Machine Overhead Shoulder Press                      | Жим сидя в Смите                                                    | shoulders | front-delts       | a press or a front raise               |
| Standing Alternating Dumbbell Press                        | Поочерёдный жим гантелей стоя                                       | shoulders | front-delts       | a press or a front raise               |
| Standing Barbell Press Behind Neck                         | Жим штанги из-за головы стоя                                        | shoulders | front-delts       | a press or a front raise               |
| Standing Bradford Press                                    | Жим Брэдфорда стоя                                                  | shoulders | front-delts       | a press or a front raise               |
| Standing Dumbbell Press                                    | Жим гантелей стоя                                                   | shoulders | front-delts       | a press or a front raise               |
| Standing Dumbbell Straight-Arm Front Delt Raise Above Head | Подъём гантелей перед собой выше головы                             | shoulders | front-delts       | a press or a front raise               |
| Standing Front Barbell Raise Over Head                     | Подъём штанги перед собой над головой                               | shoulders | front-delts       | a press or a front raise               |
| Standing Low-Pulley Deltoid Raise                          | Подъём руки в сторону от нижнего блока                              | shoulders | side-delts        | lateral raise / upright row            |
| Standing Military Press                                    | Армейский жим штанги стоя                                           | shoulders | front-delts       | a press or a front raise               |
| Standing Olympic Plate Hand Squeeze                        | Сжатие блинов пальцами стоя                                         | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Standing Palm-In One-Arm Dumbbell Press                    | Жим гантели одной рукой стоя нейтральным хватом                     | shoulders | front-delts       | a press or a front raise               |
| Standing Palms-In Dumbbell Press                           | Жим гантелей стоя нейтральным хватом                                | shoulders | front-delts       | a press or a front raise               |
| Standing Palms-Up Barbell Behind The Back Wrist Curl       | Сгибания запястий со штангой за спиной                              | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Standing Two-Arm Overhead Throw                            | Бросок медбола из-за головы двумя руками                            | shoulders | rear-delts        | a pull                                 |
| Straight Raises on Incline Bench                           | Подъём штанги прямыми руками лёжа на наклонной скамье               | shoulders | front-delts       | a press or a front raise               |
| Two-Arm Kettlebell Clean                                   | Взятие двух гирь на грудь                                           | shoulders | rear-delts        | a pull                                 |
| Two-Arm Kettlebell Jerk                                    | Толчок двух гирь                                                    | shoulders | front-delts       | a press or a front raise               |
| Two-Arm Kettlebell Military Press                          | Армейский жим двух гирь                                             | shoulders | front-delts       | a press or a front raise               |
| Upright Barbell Row                                        | Тяга штанги к подбородку                                            | shoulders | side-delts        | lateral raise / upright row            |
| Upward Stretch                                             | Растяжка вверх с руками над головой                                 | shoulders | front-delts       | a press or a front raise               |
| Wrist Circles                                              | Вращения кистями                                                    | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Wrist Roller                                               | Наматывание груза на ролик                                          | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |
| Wrist Rotations with Straight Bar                          | Вращения кистей с грифом                                            | forearms  | forearm-flexors   | wrist curl, grip or holding the weight |

### Вспомогательные

| Упражнение                                            | По-русски                                                   | Было      | Стало           | Почему                                 |
| ----------------------------------------------------- | ----------------------------------------------------------- | --------- | --------------- | -------------------------------------- |
| Ab Roller                                             | Раскатка ролика для пресса                                  | shoulders | rear-delts      | a pull                                 |
| Advanced Kettlebell Windmill                          | Мельница с гирей (усложнённая)                              | shoulders | front-delts     | a press or a front raise               |
| Alternate Hammer Curl                                 | Попеременные молотковые сгибания с гантелями                | forearms  | brachioradialis | hammer / reverse curl                  |
| Alternate Incline Dumbbell Curl                       | Попеременный подъём гантелей на бицепс на наклонной скамье  | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Alternating Floor Press                               | Попеременный жим гирь лёжа на полу                          | shoulders | front-delts     | a press or a front raise               |
| Alternating Hang Clean                                | Попеременный подъём гирь на грудь из виса                   | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Around The Worlds                                     | «Кругосветка» с гантелями лёжа                              | shoulders | front-delts     | a press or a front raise               |
| Atlas Stone Trainer                                   | Имитатор камня Атласа                                       | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Atlas Stones                                          | Камни Атласа                                                | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Axle Deadlift                                         | Становая тяга с толстым грифом (аксель)                     | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Backward Drag                                         | Тяга саней спиной вперёд                                    | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Band Assisted Pull-Up                                 | Подтягивания с резиной                                      | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Barbell Ab Rollout                                    | Раскатка штанги на пресс из упора лёжа                      | shoulders | rear-delts      | a pull                                 |
| Barbell Ab Rollout - On Knees                         | Раскатка штанги на пресс с колен                            | shoulders | rear-delts      | a pull                                 |
| Barbell Bench Press - Medium Grip                     | Жим штанги лёжа средним хватом                              | shoulders | front-delts     | a press or a front raise               |
| Barbell Curl                                          | Подъём штанги на бицепс                                     | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Barbell Deadlift                                      | Становая тяга                                               | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Barbell Guillotine Bench Press                        | Жим штанги лёжа к шее (гильотина)                           | shoulders | front-delts     | a press or a front raise               |
| Barbell Hack Squat                                    | Гакк-приседания со штангой сзади                            | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Barbell Incline Bench Press - Medium Grip             | Жим штанги на наклонной скамье средним хватом               | shoulders | front-delts     | a press or a front raise               |
| Barbell Rollout from Bench                            | Раскатка штанги на пресс со скамьи                          | shoulders | rear-delts      | a pull                                 |
| Barbell Shrug Behind The Back                         | Шраги со штангой сзади                                      | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Battling Ropes                                        | Боевые канаты                                               | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Behind Head Chest Stretch                             | Растяжка груди с руками за головой с партнёром              | shoulders | front-delts     | a press or a front raise               |
| Bench Dips                                            | Обратные отжимания от скамьи                                | shoulders | front-delts     | a press or a front raise               |
| Bench Press - Powerlifting                            | Жим лёжа (пауэрлифтинг)                                     | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Bench Press - Powerlifting                            | Жим лёжа (пауэрлифтинг)                                     | shoulders | front-delts     | a press or a front raise               |
| Bench Press - With Bands                              | Жим лёжа с резиной                                          | shoulders | front-delts     | a press or a front raise               |
| Bench Press with Chains                               | Жим лёжа с цепями                                           | shoulders | front-delts     | a press or a front raise               |
| Bent-Arm Barbell Pullover                             | Пуловер со штангой на согнутых руках                        | shoulders | rear-delts      | a pull                                 |
| Bent-Arm Dumbbell Pullover                            | Пуловер с гантелью поперёк скамьи                           | shoulders | front-delts     | a press or a front raise               |
| Bent Over Barbell Row                                 | Тяга штанги в наклоне                                       | shoulders | rear-delts      | a pull                                 |
| Bent Over Two-Dumbbell Row                            | Тяга гантелей в наклоне                                     | shoulders | rear-delts      | a pull                                 |
| Bent Press                                            | Бент-пресс с гирей                                          | shoulders | rear-delts      | a pull                                 |
| Board Press                                           | Жим лёжа с досками                                          | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Board Press                                           | Жим лёжа с досками                                          | shoulders | front-delts     | a press or a front raise               |
| Body-Up                                               | Боди-ап (разгибания рук из планки на предплечьях)           | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Bodyweight Flyes                                      | Разведения с весом тела на EZ-грифах                        | shoulders | front-delts     | a press or a front raise               |
| Bottoms-Up Clean From The Hang Position               | Взятие гири дном вверх из виса                              | shoulders | rear-delts      | a pull                                 |
| Cable Chest Press                                     | Жим от груди на блоках сидя                                 | shoulders | front-delts     | a press or a front raise               |
| Cable Crossover                                       | Сведения рук в кроссовере                                   | shoulders | front-delts     | a press or a front raise               |
| Cable Deadlifts                                       | Становая тяга с нижних блоков                               | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Cable Preacher Curl                                   | Сгибания рук на скамье Скотта на нижнем блоке               | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Car Deadlift                                          | Становая тяга машины                                        | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Car Drivers                                           | Руль с блином                                               | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Catch and Overhead Throw                              | Бросок медбола из-за головы с ловлей                        | shoulders | front-delts     | a press or a front raise               |
| Chain Press                                           | Жим цепей лёжа                                              | shoulders | front-delts     | a press or a front raise               |
| Chest And Front Of Shoulder Stretch                   | Растяжка груди и передних дельт с палкой                    | shoulders | front-delts     | a press or a front raise               |
| Chest Push from 3 point stance                        | Толчок медбола от груди из трёхопорной стойки               | shoulders | front-delts     | a press or a front raise               |
| Chest Push (multiple response)                        | Толчок медбола от груди с колен (серийно)                   | shoulders | front-delts     | a press or a front raise               |
| Chest Push (single response)                          | Толчок медбола от груди с колен (одиночный)                 | shoulders | front-delts     | a press or a front raise               |
| Chest Push with Run Release                           | Толчок медбола от груди с ускорением                        | shoulders | front-delts     | a press or a front raise               |
| Chin-Up                                               | Подтягивания обратным хватом                                | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Circus Bell                                           | Цирковая гантель                                            | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Clean                                                 | Взятие штанги на грудь                                      | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Clean                                                 | Взятие штанги на грудь                                      | shoulders | rear-delts      | a pull                                 |
| Clean Deadlift                                        | Становая тяга хватом для взятия                             | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Clean Pull                                            | Тяга для взятия на грудь                                    | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Clean Shrug                                           | Шраги хватом для взятия                                     | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Clean Shrug                                           | Шраги хватом для взятия                                     | shoulders | rear-delts      | a pull                                 |
| Clean and Press                                       | Взятие на грудь и жим стоя                                  | shoulders | front-delts     | a press or a front raise               |
| Clean from Blocks                                     | Взятие на грудь с плинтов                                   | shoulders | rear-delts      | a pull                                 |
| Clock Push-Up                                         | Отжимания «часы»                                            | shoulders | front-delts     | a press or a front raise               |
| Close-Grip Barbell Bench Press                        | Жим штанги лёжа узким хватом                                | shoulders | front-delts     | a press or a front raise               |
| Close-Grip Dumbbell Press                             | Жим гантели лёжа узким хватом поперёк скамьи                | shoulders | front-delts     | a press or a front raise               |
| Close-Grip EZ-Bar Curl with Band                      | Подъём EZ-грифа на бицепс узким хватом с резиной            | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Close-Grip EZ-Bar Press                               | Жим EZ-грифа лёжа узким хватом                              | shoulders | front-delts     | a press or a front raise               |
| Close-Grip EZ Bar Curl                                | Подъём EZ-грифа на бицепс узким хватом                      | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Close-Grip Front Lat Pulldown                         | Тяга верхнего блока к груди узким хватом                    | shoulders | rear-delts      | a pull                                 |
| Close-Grip Push-Up off of a Dumbbell                  | Отжимания узким хватом от гантели                           | shoulders | front-delts     | a press or a front raise               |
| Close-Grip Standing Barbell Curl                      | Подъём штанги на бицепс узким хватом                        | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Conan's Wheel                                         | Колесо Конана                                               | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Conan's Wheel                                         | Колесо Конана                                               | shoulders | front-delts     | a press or a front raise               |
| Concentration Curls                                   | Концентрированные сгибания с гантелью                       | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Cross Body Hammer Curl                                | Молотковые сгибания к противоположному плечу                | forearms  | brachioradialis | hammer / reverse curl                  |
| Cross Over - With Bands                               | Сведения рук с резиной                                      | shoulders | front-delts     | a press or a front raise               |
| Crucifix                                              | Распятие (удержание веса в стороны)                         | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Deadlift with Bands                                   | Становая тяга с резиной                                     | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Deadlift with Chains                                  | Становая тяга с цепями                                      | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Decline Barbell Bench Press                           | Жим штанги лёжа головой вниз                                | shoulders | front-delts     | a press or a front raise               |
| Decline Close-Grip Bench To Skull Crusher             | Жим узким хватом и французский жим лёжа головой вниз        | shoulders | front-delts     | a press or a front raise               |
| Decline Dumbbell Bench Press                          | Жим гантелей лёжа головой вниз                              | shoulders | front-delts     | a press or a front raise               |
| Decline Push-Up                                       | Отжимания с ногами на возвышении                            | shoulders | front-delts     | a press or a front raise               |
| Decline Smith Press                                   | Жим в Смите на скамье с обратным наклоном                   | shoulders | front-delts     | a press or a front raise               |
| Deficit Deadlift                                      | Становая тяга с дефицитом                                   | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Dip Machine                                           | Отжимания в тренажёре                                       | shoulders | front-delts     | a press or a front raise               |
| Dips - Chest Version                                  | Отжимания на брусьях на грудь                               | shoulders | front-delts     | a press or a front raise               |
| Dips - Triceps Version                                | Отжимания на брусьях на трицепс                             | shoulders | front-delts     | a press or a front raise               |
| Double Kettlebell Alternating Hang Clean              | Попеременное взятие двух гирь на грудь с виса               | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Double Kettlebell Windmill                            | Мельница с двумя гирями                                     | shoulders | rear-delts      | a pull                                 |
| Drag Curl                                             | Драг-сгибания со штангой                                    | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Drop Push                                             | Плиометрические отжимания со спрыгиванием с платформ        | shoulders | front-delts     | a press or a front raise               |
| Dumbbell Alternate Bicep Curl                         | Попеременные подъёмы гантелей на бицепс                     | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Dumbbell Bench Press                                  | Жим гантелей лёжа                                           | shoulders | front-delts     | a press or a front raise               |
| Dumbbell Bench Press with Neutral Grip                | Жим гантелей лёжа нейтральным хватом                        | shoulders | front-delts     | a press or a front raise               |
| Dumbbell Bicep Curl                                   | Подъём гантелей на бицепс                                   | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Dumbbell Clean                                        | Взятие гантелей на грудь                                    | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Dumbbell Clean                                        | Взятие гантелей на грудь                                    | shoulders | rear-delts      | a pull                                 |
| Dumbbell Floor Press                                  | Жим гантелей лёжа на полу                                   | shoulders | front-delts     | a press or a front raise               |
| Dumbbell Incline Row                                  | Тяга гантелей лёжа грудью на наклонной скамье               | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Dumbbell Incline Row                                  | Тяга гантелей лёжа грудью на наклонной скамье               | shoulders | rear-delts      | a pull                                 |
| EZ-Bar Skullcrusher                                   | Французский жим EZ-грифа лёжа                               | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Elbows Back                                           | Растяжка: локти назад                                       | shoulders | front-delts     | a press or a front raise               |
| Extended Range One-Arm Kettlebell Floor Press         | Жим гири одной рукой лёжа на полу с увеличенной амплитудой  | shoulders | front-delts     | a press or a front raise               |
| Floor Press                                           | Жим штанги лёжа на полу                                     | shoulders | front-delts     | a press or a front raise               |
| Floor Press with Chains                               | Жим штанги лёжа на полу с цепями                            | shoulders | front-delts     | a press or a front raise               |
| Forward Drag with Press                               | Тяга саней вперёд с жимом                                   | shoulders | front-delts     | a press or a front raise               |
| Front Raise And Pullover                              | Подъём штанги перед собой с пуловером лёжа                  | shoulders | rear-delts      | a pull                                 |
| Full Range-Of-Motion Lat Pulldown                     | Тяга двух верхних блоков в полной амплитуде                 | shoulders | rear-delts      | a pull                                 |
| Goblet Squat                                          | Гоблет-присед с гирей                                       | shoulders | front-delts     | a press or a front raise               |
| Hammer Grip Incline DB Bench Press                    | Жим гантелей на наклонной скамье нейтральным хватом         | shoulders | front-delts     | a press or a front raise               |
| Hang Clean                                            | Взятие на грудь с виса                                      | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Hang Clean                                            | Взятие на грудь с виса                                      | shoulders | rear-delts      | a pull                                 |
| Hang Clean - Below the Knees                          | Взятие на грудь с виса ниже колен                           | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Hang Clean - Below the Knees                          | Взятие на грудь с виса ниже колен                           | shoulders | rear-delts      | a pull                                 |
| Hang Snatch                                           | Рывок с виса                                                | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Hang Snatch                                           | Рывок с виса                                                | shoulders | rear-delts      | a pull                                 |
| Hang Snatch - Below Knees                             | Рывок с виса ниже колен                                     | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Hang Snatch - Below Knees                             | Рывок с виса ниже колен                                     | shoulders | rear-delts      | a pull                                 |
| Heaving Snatch Balance                                | Уход в сед под рывок с подбросом                            | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Heaving Snatch Balance                                | Уход в сед под рывок с подбросом                            | shoulders | front-delts     | a press or a front raise               |
| Heavy Bag Thrust                                      | Толчок тяжёлого мешка                                       | shoulders | front-delts     | a press or a front raise               |
| Incline Barbell Triceps Extension                     | Французский жим штанги на наклонной скамье                  | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Incline Bench Pull                                    | Тяга гантелей лёжа грудью на наклонной скамье               | shoulders | rear-delts      | a pull                                 |
| Incline Cable Chest Press                             | Жим от груди с блоков вверх сидя                            | shoulders | front-delts     | a press or a front raise               |
| Incline Cable Flye                                    | Разведения на наклонной скамье в кроссовере                 | shoulders | front-delts     | a press or a front raise               |
| Incline Dumbbell Bench With Palms Facing In           | Жим гантелей на наклонной скамье нейтральным хватом         | shoulders | front-delts     | a press or a front raise               |
| Incline Dumbbell Flyes                                | Разведения гантелей на наклонной скамье                     | shoulders | front-delts     | a press or a front raise               |
| Incline Dumbbell Flyes - With A Twist                 | Разведения гантелей на наклонной скамье с разворотом кистей | shoulders | front-delts     | a press or a front raise               |
| Incline Dumbbell Press                                | Жим гантелей на наклонной скамье                            | shoulders | front-delts     | a press or a front raise               |
| Incline Push-Up                                       | Отжимания от скамьи                                         | shoulders | front-delts     | a press or a front raise               |
| Incline Push-Up Close-Grip                            | Отжимания от грифа узким хватом                             | shoulders | front-delts     | a press or a front raise               |
| Incline Push-Up Depth Jump                            | Плиометрические отжимания со степов, ноги на возвышении     | shoulders | front-delts     | a press or a front raise               |
| Incline Push-Up Medium                                | Отжимания от грифа средним хватом                           | shoulders | front-delts     | a press or a front raise               |
| Incline Push-Up Reverse Grip                          | Отжимания от грифа обратным хватом                          | shoulders | front-delts     | a press or a front raise               |
| Incline Push-Up Wide                                  | Отжимания от грифа широким хватом                           | shoulders | front-delts     | a press or a front raise               |
| Isometric Chest Squeezes                              | Изометрическое сжатие ладоней перед грудью                  | shoulders | front-delts     | a press or a front raise               |
| Isometric Wipers                                      | «Дворники» в упоре лёжа                                     | shoulders | front-delts     | a press or a front raise               |
| JM Press                                              | JM-жим                                                      | shoulders | front-delts     | a press or a front raise               |
| Keg Load                                              | Погрузка бочонков                                           | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Keg Load                                              | Погрузка бочонков                                           | shoulders | rear-delts      | a pull                                 |
| Kettlebell Figure 8                                   | Восьмёрка с гирей                                           | shoulders | rear-delts      | a pull                                 |
| Kettlebell Hang Clean                                 | Подъём гири на грудь с виса                                 | shoulders | rear-delts      | a pull                                 |
| Kettlebell Overhead Triceps Extension                 | Французский жим гири стоя                                   | shoulders | front-delts     | a press or a front raise               |
| Kettlebell Pass Between The Legs                      | Передача гири между ногами                                  | shoulders | rear-delts      | a pull                                 |
| Kettlebell Pistol Squat                               | Пистолет с гирей                                            | shoulders | front-delts     | a press or a front raise               |
| Kettlebell Sumo High Pull                             | Сумо-тяга гири к подбородку                                 | shoulders | rear-delts      | a pull                                 |
| Kettlebell Windmill                                   | Мельница с гирей                                            | shoulders | rear-delts      | a pull                                 |
| Kipping Muscle Up                                     | Выход силой на кольцах с киппингом                          | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Kipping Muscle Up                                     | Выход силой на кольцах с киппингом                          | shoulders | rear-delts      | a pull                                 |
| Landmine 180's                                        | Повороты на 180° с грифом в лендмайне                       | shoulders | rear-delts      | a pull                                 |
| Leg-Over Floor Press                                  | Жим гири лёжа на полу, нога на ногу                         | shoulders | front-delts     | a press or a front raise               |
| Leverage Chest Press                                  | Жим от груди в рычажном тренажёре                           | shoulders | front-delts     | a press or a front raise               |
| Leverage Decline Chest Press                          | Жим под углом вниз в рычажном тренажёре                     | shoulders | front-delts     | a press or a front raise               |
| Leverage Incline Chest Press                          | Наклонный жим в рычажном тренажёре                          | shoulders | front-delts     | a press or a front raise               |
| Leverage Shrug                                        | Шраги в рычажном тренажёре                                  | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| London Bridges                                        | Лондонские мосты на канате                                  | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Low Cable Crossover                                   | Сведения рук в кроссовере снизу вверх                       | shoulders | front-delts     | a press or a front raise               |
| Lying Dumbbell Tricep Extension                       | Французский жим гантелей лёжа                               | shoulders | front-delts     | a press or a front raise               |
| Machine Bench Press                                   | Жим от груди в тренажёре                                    | shoulders | front-delts     | a press or a front raise               |
| Medicine Ball Chest Pass                              | Передача медбола от груди                                   | shoulders | front-delts     | a press or a front raise               |
| Medicine Ball Full Twist                              | Передача медбола с поворотом спиной к спине                 | shoulders | rear-delts      | a pull                                 |
| Mountain Climbers                                     | Скалолаз                                                    | shoulders | rear-delts      | a pull                                 |
| Muscle Snatch                                         | Мышечный рывок                                              | shoulders | rear-delts      | a pull                                 |
| Muscle Up                                             | Выход силой на кольцах                                      | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Muscle Up                                             | Выход силой на кольцах                                      | shoulders | rear-delts      | a pull                                 |
| Neck Press                                            | Жим штанги лёжа к шее                                       | shoulders | front-delts     | a press or a front raise               |
| One-Arm Dumbbell Row                                  | Тяга гантели одной рукой в наклоне                          | shoulders | rear-delts      | a pull                                 |
| One-Arm Kettlebell Clean                              | Подъём гири на грудь одной рукой                            | shoulders | rear-delts      | a pull                                 |
| One-Arm Kettlebell Swings                             | Свинг гирей одной рукой                                     | shoulders | rear-delts      | a pull                                 |
| One-Arm Medicine Ball Slam                            | Бросок медбола в пол одной рукой                            | shoulders | rear-delts      | a pull                                 |
| One-Arm Open Palm Kettlebell Clean                    | Подъём гири на открытую ладонь одной рукой                  | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| One-Arm Open Palm Kettlebell Clean                    | Подъём гири на открытую ладонь одной рукой                  | shoulders | rear-delts      | a pull                                 |
| One-Arm Overhead Kettlebell Squats                    | Приседания с гирей над головой одной рукой                  | shoulders | front-delts     | a press or a front raise               |
| One Arm Chin-Up                                       | Подтягивания одной рукой с полотенцем                       | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| One Arm Dumbbell Bench Press                          | Жим гантели одной рукой лёжа                                | shoulders | front-delts     | a press or a front raise               |
| One Arm Floor Press                                   | Жим штанги одной рукой лёжа на полу                         | shoulders | front-delts     | a press or a front raise               |
| Open Palm Kettlebell Clean                            | Взятие гири на открытые ладони                              | shoulders | rear-delts      | a pull                                 |
| Otis-Up                                               | Отис-ап (подъём корпуса с жимом веса)                       | shoulders | rear-delts      | a pull                                 |
| Overhead Squat                                        | Приседания со штангой над головой                           | shoulders | front-delts     | a press or a front raise               |
| Overhead Stretch                                      | Растяжка с руками над головой                               | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Pallof Press                                          | Жим Паллофа                                                 | shoulders | rear-delts      | a pull                                 |
| Pallof Press With Rotation                            | Жим Паллофа с поворотом                                     | shoulders | rear-delts      | a pull                                 |
| Parallel Bar Dip                                      | Отжимания на брусьях                                        | shoulders | front-delts     | a press or a front raise               |
| Pin Presses                                           | Жим лёжа с упоров в силовой раме                            | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Pin Presses                                           | Жим лёжа с упоров в силовой раме                            | shoulders | front-delts     | a press or a front raise               |
| Plyo Kettlebell Pushups                               | Плиометрические отжимания с переходом через гирю            | shoulders | front-delts     | a press or a front raise               |
| Plyo Push-up                                          | Плиометрические отжимания                                   | shoulders | front-delts     | a press or a front raise               |
| Power Clean                                           | Взятие штанги на грудь в стойку                             | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Power Clean                                           | Взятие штанги на грудь в стойку                             | shoulders | rear-delts      | a pull                                 |
| Power Jerk                                            | Толчковый швунг                                             | shoulders | front-delts     | a press or a front raise               |
| Power Snatch                                          | Рывок штанги в стойку                                       | shoulders | rear-delts      | a pull                                 |
| Power Snatch from Blocks                              | Рывок штанги в стойку с плинтов                             | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Power Snatch from Blocks                              | Рывок штанги в стойку с плинтов                             | shoulders | rear-delts      | a pull                                 |
| Power Stairs                                          | Подъём снаряда по ступеням (силовая лестница)               | shoulders | rear-delts      | a pull                                 |
| Preacher Hammer Dumbbell Curl                         | Молотковые сгибания с гантелями на скамье Скотта            | forearms  | brachioradialis | hammer / reverse curl                  |
| Press Sit-Up                                          | Подъём корпуса с жимом штанги                               | shoulders | front-delts     | a press or a front raise               |
| Prowler Sprint                                        | Спринт с толканием саней                                    | shoulders | front-delts     | a press or a front raise               |
| Push-Up Wide                                          | Отжимания с широкой постановкой рук                         | shoulders | front-delts     | a press or a front raise               |
| Push-Ups - Close Triceps Position                     | Отжимания с узкой постановкой рук                           | shoulders | front-delts     | a press or a front raise               |
| Push-Ups With Feet Elevated                           | Отжимания с ногами на скамье                                | shoulders | front-delts     | a press or a front raise               |
| Push-Ups With Feet On An Exercise Ball                | Отжимания с ногами на фитболе                               | shoulders | front-delts     | a press or a front raise               |
| Push Up to Side Plank                                 | Отжимания с переходом в боковую планку                      | shoulders | front-delts     | a press or a front raise               |
| Pushups                                               | Отжимания от пола                                           | shoulders | front-delts     | a press or a front raise               |
| Pushups (Close and Wide Hand Positions)               | Отжимания с узкой и широкой постановкой рук                 | shoulders | front-delts     | a press or a front raise               |
| Pyramid                                               | Растяжка «Пирамида» на фитболе                              | shoulders | front-delts     | a press or a front raise               |
| Rack Delivery                                         | Перевод штанги на грудь из положения «пугало»               | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Rack Pull with Bands                                  | Тяга с упоров в раме с резиной                              | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Rack Pulls                                            | Тяга с упоров в силовой раме                                | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Reverse Band Bench Press                              | Жим штанги лёжа с облегчающей резиной                       | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Reverse Band Bench Press                              | Жим штанги лёжа с облегчающей резиной                       | shoulders | front-delts     | a press or a front raise               |
| Reverse Band Box Squat                                | Приседания на бокс с облегчающей резиной                    | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Reverse Band Sumo Deadlift                            | Становая тяга сумо с облегчающей резиной                    | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Reverse Barbell Curl                                  | Подъём штанги на бицепс обратным хватом                     | forearms  | brachioradialis | hammer / reverse curl                  |
| Reverse Barbell Preacher Curls                        | Сгибания с EZ-грифом на скамье Скотта обратным хватом       | forearms  | brachioradialis | hammer / reverse curl                  |
| Reverse Cable Curl                                    | Сгибания рук на нижнем блоке обратным хватом                | forearms  | brachioradialis | hammer / reverse curl                  |
| Reverse Grip Bent-Over Rows                           | Тяга штанги в наклоне обратным хватом                       | shoulders | rear-delts      | a pull                                 |
| Reverse Plate Curls                                   | Подъём блина на бицепс обратным хватом                      | forearms  | brachioradialis | hammer / reverse curl                  |
| Reverse Triceps Bench Press                           | Жим штанги лёжа узким обратным хватом                       | shoulders | front-delts     | a press or a front raise               |
| Rickshaw Deadlift                                     | Становая тяга с рамой (рикша)                               | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Ring Dips                                             | Отжимания на кольцах                                        | shoulders | front-delts     | a press or a front raise               |
| Rocky Pull-Ups/Pulldowns                              | Подтягивания «Рокки» (к груди и за голову)                  | shoulders | rear-delts      | a pull                                 |
| Romanian Deadlift from Deficit                        | Румынская тяга с подставки (с дефицитом)                    | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Rope Climb                                            | Лазание по канату                                           | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Rope Climb                                            | Лазание по канату                                           | shoulders | rear-delts      | a pull                                 |
| Sandbag Load                                          | Погрузка мешков с песком                                    | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Sandbag Load                                          | Погрузка мешков с песком                                    | shoulders | rear-delts      | a pull                                 |
| Seated Biceps                                         | Растяжка бицепса сидя с партнёром                           | shoulders | front-delts     | a press or a front raise               |
| Seated Cable Rows                                     | Тяга нижнего блока сидя                                     | shoulders | rear-delts      | a pull                                 |
| Side Bridge                                           | Боковая планка                                              | shoulders | front-delts     | a press or a front raise               |
| Side To Side Chins                                    | Подтягивания широким хватом со смещением в стороны          | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Side To Side Chins                                    | Подтягивания широким хватом со смещением в стороны          | shoulders | rear-delts      | a pull                                 |
| Side Wrist Pull                                       | Растяжка спины с вытяжением руки за запястье                | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Single-Arm Push-Up                                    | Отжимания на одной руке                                     | shoulders | front-delts     | a press or a front raise               |
| Single Dumbbell Raise                                 | Подъём гантели перед собой двумя руками                     | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Sledgehammer Swings                                   | Удары кувалдой по покрышке                                  | forearms  | brachioradialis | hammer / reverse curl                  |
| Sledgehammer Swings                                   | Удары кувалдой по покрышке                                  | shoulders | rear-delts      | a pull                                 |
| Smith Machine Behind the Back Shrug                   | Шраги в Смите за спиной                                     | shoulders | rear-delts      | a pull                                 |
| Smith Machine Bench Press                             | Жим лёжа в Смите                                            | shoulders | front-delts     | a press or a front raise               |
| Smith Machine Bent Over Row                           | Тяга в наклоне в Смите                                      | shoulders | rear-delts      | a pull                                 |
| Smith Machine Close-Grip Bench Press                  | Жим лёжа узким хватом в Смите                               | shoulders | front-delts     | a press or a front raise               |
| Smith Machine Decline Press                           | Жим лёжа головой вниз в Смите                               | shoulders | front-delts     | a press or a front raise               |
| Smith Machine Hang Power Clean                        | Взятие на грудь с виса в Смите                              | shoulders | rear-delts      | a pull                                 |
| Smith Machine Incline Bench Press                     | Жим лёжа на наклонной скамье в Смите                        | shoulders | front-delts     | a press or a front raise               |
| Smith Machine Upright Row                             | Тяга к подбородку в Смите                                   | shoulders | side-delts      | lateral raise / upright row            |
| Snatch                                                | Рывок                                                       | shoulders | rear-delts      | a pull                                 |
| Snatch Balance                                        | Уход в рывковый сед со штангой за головой                   | shoulders | front-delts     | a press or a front raise               |
| Snatch Deadlift                                       | Рывковая тяга                                               | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Snatch Shrug                                          | Рывковые шраги                                              | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Snatch Shrug                                          | Рывковые шраги                                              | shoulders | rear-delts      | a pull                                 |
| Snatch from Blocks                                    | Рывок с плинтов                                             | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Snatch from Blocks                                    | Рывок с плинтов                                             | shoulders | rear-delts      | a pull                                 |
| Spell Caster                                          | Повороты корпуса с гантелями «заклинатель»                  | shoulders | rear-delts      | a pull                                 |
| Spider Crawl                                          | Ползание «паук»                                             | shoulders | rear-delts      | a pull                                 |
| Split Clean                                           | Взятие на грудь в ножницы                                   | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Split Clean                                           | Взятие на грудь в ножницы                                   | shoulders | rear-delts      | a pull                                 |
| Split Jerk                                            | Толчок в ножницы                                            | shoulders | front-delts     | a press or a front raise               |
| Split Snatch                                          | Рывок в ножницы                                             | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Split Snatch                                          | Рывок в ножницы                                             | shoulders | rear-delts      | a pull                                 |
| Squat Jerk                                            | Толчок с уходом в присед                                    | shoulders | front-delts     | a press or a front raise               |
| Standing Bent-Over One-Arm Dumbbell Triceps Extension | Разгибание руки с гантелью в наклоне                        | shoulders | front-delts     | a press or a front raise               |
| Standing Biceps Stretch                               | Растяжка бицепса стоя                                       | shoulders | front-delts     | a press or a front raise               |
| Standing Cable Chest Press                            | Жим от груди в кроссовере стоя                              | shoulders | front-delts     | a press or a front raise               |
| Standing Cable Lift                                   | Диагональная тяга нижнего блока снизу вверх                 | shoulders | rear-delts      | a pull                                 |
| Standing Cable Wood Chop                              | Дровосек на верхнем блоке                                   | shoulders | rear-delts      | a pull                                 |
| Standing Concentration Curl                           | Концентрированный подъём на бицепс стоя в наклоне           | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Standing Dumbbell Reverse Curl                        | Подъём гантелей на бицепс обратным хватом стоя              | forearms  | brachioradialis | hammer / reverse curl                  |
| Standing Dumbbell Upright Row                         | Тяга гантелей к подбородку                                  | shoulders | side-delts      | lateral raise / upright row            |
| Standing Low-Pulley Deltoid Raise                     | Подъём руки в сторону от нижнего блока                      | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Standing Low-Pulley One-Arm Triceps Extension         | Разгибание руки из-за головы с нижнего блока стоя           | shoulders | front-delts     | a press or a front raise               |
| Standing One-Arm Dumbbell Triceps Extension           | Французский жим с гантелью одной рукой стоя                 | shoulders | front-delts     | a press or a front raise               |
| Standing Overhead Barbell Triceps Extension           | Французский жим со штангой стоя                             | shoulders | front-delts     | a press or a front raise               |
| Star Jump                                             | Прыжок «звезда»                                             | shoulders | front-delts     | a press or a front raise               |
| Straight-Arm Dumbbell Pullover                        | Пуловер с гантелью поперёк скамьи                           | shoulders | rear-delts      | a pull                                 |
| Sumo Deadlift                                         | Становая тяга сумо                                          | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Sumo Deadlift with Bands                              | Становая тяга сумо с резиной                                | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Sumo Deadlift with Chains                             | Становая тяга сумо с цепями                                 | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Supine Chest Throw                                    | Выброс медбола от груди лёжа                                | shoulders | front-delts     | a press or a front raise               |
| Supine One-Arm Overhead Throw                         | Бросок медбола одной рукой из-за головы лёжа                | shoulders | rear-delts      | a pull                                 |
| Supine Two-Arm Overhead Throw                         | Бросок медбола двумя руками из-за головы лёжа               | shoulders | rear-delts      | a pull                                 |
| Suspended Fallout                                     | Выкат на петлях TRX                                         | shoulders | rear-delts      | a pull                                 |
| Suspended Push-Up                                     | Отжимания на петлях TRX                                     | shoulders | front-delts     | a press or a front raise               |
| Svend Press                                           | Жим Свенда                                                  | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Svend Press                                           | Жим Свенда                                                  | shoulders | front-delts     | a press or a front raise               |
| Tate Press                                            | Жим Тейта                                                   | shoulders | front-delts     | a press or a front raise               |
| Tire Flip                                             | Кантовка покрышки                                           | forearms  | forearm-flexors | wrist curl, grip or holding the weight |
| Tire Flip                                             | Кантовка покрышки                                           | shoulders | rear-delts      | a pull                                 |
| Tricep Side Stretch                                   | Растяжка трицепса рукой поперёк тела                        | shoulders | front-delts     | a press or a front raise               |
| Underhand Cable Pulldowns                             | Тяга верхнего блока обратным хватом                         | shoulders | rear-delts      | a pull                                 |
| Upright Cable Row                                     | Тяга нижнего блока к подбородку                             | shoulders | side-delts      | lateral raise / upright row            |
| Upright Row - With Bands                              | Тяга резины к подбородку                                    | shoulders | side-delts      | lateral raise / upright row            |
| V-Bar Pulldown                                        | Тяга верхнего блока V-рукоятью                              | shoulders | rear-delts      | a pull                                 |
| V-Bar Pullup                                          | Подтягивания с V-рукоятью                                   | shoulders | rear-delts      | a pull                                 |
| Vertical Swing                                        | Мах гантелью вверх с выпрыгиванием                          | shoulders | rear-delts      | a pull                                 |
| Weighted Bench Dip                                    | Обратные отжимания от скамьи с отягощением                  | shoulders | front-delts     | a press or a front raise               |
| Wide-Grip Barbell Bench Press                         | Жим штанги лёжа широким хватом                              | shoulders | front-delts     | a press or a front raise               |
| Wide-Grip Decline Barbell Bench Press                 | Жим штанги лёжа головой вниз широким хватом                 | shoulders | front-delts     | a press or a front raise               |
| Wide-Grip Decline Barbell Pullover                    | Пуловер со штангой широким хватом на скамье головой вниз    | shoulders | rear-delts      | a pull                                 |
| Wide-Grip Lat Pulldown                                | Тяга верхнего блока к груди широким хватом                  | shoulders | rear-delts      | a pull                                 |
| Wide-Grip Pulldown Behind The Neck                    | Тяга верхнего блока за голову широким хватом                | shoulders | rear-delts      | a pull                                 |
| Wide-Grip Rear Pull-Up                                | Подтягивания за голову широким хватом                       | shoulders | rear-delts      | rear / reverse fly / face pull         |
| Wrist Roller                                          | Наматывание груза на ролик                                  | shoulders | rear-delts      | a pull                                 |
| Zottman Curl                                          | Сгибания Зоттмана                                           | forearms  | brachioradialis | hammer / reverse curl                  |
| Zottman Preacher Curl                                 | Сгибания Зоттмана на скамье Скотта                          | forearms  | brachioradialis | hammer / reverse curl                  |

## 3. «Вес тела + отягощение» (I3)

| Упражнение             | По-русски                                          | Оборудование           |
| ---------------------- | -------------------------------------------------- | ---------------------- |
| Pullups                | Подтягивания                                       | body-only, pull-up-bar |
| Weighted Pull Ups      | Подтягивания с отягощением                         | other, pull-up-bar     |
| Chin-Up                | Подтягивания обратным хватом                       | body-only, pull-up-bar |
| One Arm Chin-Up        | Подтягивания одной рукой с полотенцем              | other, pull-up-bar     |
| Mixed Grip Chin        | Подтягивания разнохватом                           | other, pull-up-bar     |
| Side To Side Chins     | Подтягивания широким хватом со смещением в стороны | other, pull-up-bar     |
| Gironda Sternum Chins  | Подтягивания Жиронды к грудине                     | other, pull-up-bar     |
| V-Bar Pullup           | Подтягивания с V-рукоятью                          | body-only, pull-up-bar |
| Wide-Grip Rear Pull-Up | Подтягивания за голову широким хватом              | body-only, pull-up-bar |
| Dips - Chest Version   | Отжимания на брусьях на грудь                      | other, dip-bars        |
| Dips - Triceps Version | Отжимания на брусьях на трицепс                    | body-only, dip-bars    |
| Parallel Bar Dip       | Отжимания на брусьях                               | other, dip-bars        |
| Ring Dips              | Отжимания на кольцах                               | other                  |

Не отмечены: отжимания от скамьи, подтягивания в гравитроне и с резиной, выходы силой, отжимания от пола.

## 4. Кандидаты в «100 ходовых» (I4)

Силовые, уровень beginner / intermediate, обычное оборудование зала; наши 20 сюда не входят — они уже вычитаны.

| #   | Упражнение                                | По-русски (черновик)                                  | Синонимы                    | Оборудование           |
| --- | ----------------------------------------- | ----------------------------------------------------- | --------------------------- | ---------------------- |
| 1   | Barbell Incline Bench Press - Medium Grip | Жим штанги на наклонной скамье средним хватом         | —                           | barbell                |
| 2   | Close-Grip Barbell Bench Press            | Жим штанги лёжа узким хватом                          | жим узким                   | barbell                |
| 3   | Decline Barbell Bench Press               | Жим штанги лёжа головой вниз                          | —                           | barbell                |
| 4   | Wide-Grip Barbell Bench Press             | Жим штанги лёжа широким хватом                        | —                           | barbell                |
| 5   | Dumbbell Bench Press                      | Жим гантелей лёжа                                     | —                           | dumbbells              |
| 6   | Incline Dumbbell Press                    | Жим гантелей на наклонной скамье                      | —                           | dumbbells              |
| 7   | Decline Dumbbell Bench Press              | Жим гантелей лёжа головой вниз                        | —                           | dumbbells              |
| 8   | Dumbbell Flyes                            | Разведения гантелей лёжа                              | разводка                    | dumbbells              |
| 9   | Incline Dumbbell Flyes                    | Разведения гантелей на наклонной скамье               | —                           | dumbbells              |
| 10  | Cable Crossover                           | Сведения рук в кроссовере                             | кроссовер                   | cable                  |
| 11  | Low Cable Crossover                       | Сведения рук в кроссовере снизу вверх                 | —                           | cable                  |
| 12  | Butterfly                                 | Сведения рук в тренажёре                              | бабочка, пек-дек            | machine                |
| 13  | Machine Bench Press                       | Жим от груди в тренажёре                              | —                           | machine                |
| 14  | Smith Machine Bench Press                 | Жим лёжа в Смите                                      | —                           | machine                |
| 15  | Smith Machine Incline Bench Press         | Жим лёжа на наклонной скамье в Смите                  | —                           | machine                |
| 16  | Pushups                                   | Отжимания от пола                                     | —                           | body-only              |
| 17  | Push-Up Wide                              | Отжимания с широкой постановкой рук                   | —                           | body-only              |
| 18  | Push-Ups - Close Triceps Position         | Отжимания с узкой постановкой рук                     | —                           | body-only              |
| 19  | Dips - Chest Version                      | Отжимания на брусьях на грудь                         | брусья                      | other, dip-bars        |
| 20  | Bent-Arm Dumbbell Pullover                | Пуловер с гантелью поперёк скамьи                     | пуловер                     | dumbbells              |
| 21  | Barbell Deadlift                          | Становая тяга                                         | становая                    | barbell                |
| 22  | Romanian Deadlift                         | Румынская тяга                                        | румынка                     | barbell                |
| 23  | Stiff-Legged Barbell Deadlift             | Становая тяга на прямых ногах со штангой              | мёртвая тяга                | barbell                |
| 24  | Sumo Deadlift                             | Становая тяга сумо                                    | сумо, становая сумо         | barbell                |
| 25  | Bent Over Barbell Row                     | Тяга штанги в наклоне                                 | —                           | barbell                |
| 26  | Reverse Grip Bent-Over Rows               | Тяга штанги в наклоне обратным хватом                 | —                           | barbell                |
| 27  | One-Arm Dumbbell Row                      | Тяга гантели одной рукой в наклоне                    | —                           | dumbbells              |
| 28  | Bent Over Two-Dumbbell Row                | Тяга гантелей в наклоне                               | —                           | dumbbells              |
| 29  | T-Bar Row with Handle                     | Тяга Т-грифа с рукоятью                               | тяга т-грифа, тяга т-штанги | barbell                |
| 30  | Seated Cable Rows                         | Тяга нижнего блока сидя                               | горизонтальная тяга         | cable                  |
| 31  | Seated One-arm Cable Pulley Rows          | Тяга нижнего блока одной рукой сидя                   | —                           | cable                  |
| 32  | Wide-Grip Lat Pulldown                    | Тяга верхнего блока к груди широким хватом            | —                           | cable                  |
| 33  | Close-Grip Front Lat Pulldown             | Тяга верхнего блока к груди узким хватом              | —                           | cable                  |
| 34  | V-Bar Pulldown                            | Тяга верхнего блока V-рукоятью                        | —                           | cable                  |
| 35  | Underhand Cable Pulldowns                 | Тяга верхнего блока обратным хватом                   | —                           | cable                  |
| 36  | Straight-Arm Pulldown                     | Тяга верхнего блока прямыми руками                    | пуловер на блоке            | cable                  |
| 37  | Pullups                                   | Подтягивания                                          | —                           | body-only, pull-up-bar |
| 38  | Chin-Up                                   | Подтягивания обратным хватом                          | —                           | body-only, pull-up-bar |
| 39  | Inverted Row                              | Австралийские подтягивания                            | горизонтальные подтягивания |                        |
| 40  | Hyperextensions (Back Extensions)         | Гиперэкстензия                                        | —                           | other                  |
| 41  | Barbell Shrug                             | Шраги со штангой                                      | —                           | barbell                |
| 42  | Dumbbell Shrug                            | Шраги с гантелями                                     | —                           | dumbbells              |
| 43  | Standing Military Press                   | Армейский жим штанги стоя                             | армейский жим, жим стоя     | barbell                |
| 44  | Seated Barbell Military Press             | Жим штанги сидя                                       | армейский жим сидя          | barbell                |
| 45  | Dumbbell Shoulder Press                   | Жим гантелей сидя                                     | —                           | dumbbells              |
| 46  | Seated Dumbbell Press                     | Жим гантелей сидя                                     | —                           | dumbbells              |
| 47  | Arnold Dumbbell Press                     | Жим Арнольда                                          | —                           | dumbbells              |
| 48  | Machine Shoulder (Military) Press         | Жим от плеч в тренажёре                               | —                           | machine                |
| 49  | Smith Machine Overhead Shoulder Press     | Жим сидя в Смите                                      | —                           | machine                |
| 50  | Side Lateral Raise                        | Махи гантелями в стороны                              | —                           | dumbbells              |
| 51  | Seated Side Lateral Raise                 | Махи гантелями в стороны сидя                         | —                           | dumbbells              |
| 52  | Front Dumbbell Raise                      | Подъёмы гантелей перед собой поочерёдно               | —                           | dumbbells              |
| 53  | Front Cable Raise                         | Подъём руки перед собой на нижнем блоке               | —                           | cable                  |
| 54  | Reverse Flyes                             | Обратные разведения гантелей лёжа на наклонной скамье | —                           | dumbbells              |
| 55  | Reverse Machine Flyes                     | Обратные разведения в тренажёре                       | обратная бабочка            | machine                |
| 56  | Seated Bent-Over Rear Delt Raise          | Махи гантелями в наклоне сидя                         | махи на заднюю дельту       | dumbbells              |
| 57  | Face Pull                                 | Тяга каната к лицу                                    | фейс-пулл                   | cable                  |
| 58  | Upright Barbell Row                       | Тяга штанги к подбородку                              | протяжка                    | barbell                |
| 59  | EZ-Bar Curl                               | Подъём EZ-грифа на бицепс                             | —                           | ez-bar                 |
| 60  | Dumbbell Bicep Curl                       | Подъём гантелей на бицепс                             | —                           | dumbbells              |
| 61  | Dumbbell Alternate Bicep Curl             | Попеременные подъёмы гантелей на бицепс               | —                           | dumbbells              |
| 62  | Incline Dumbbell Curl                     | Сгибания рук с гантелями на наклонной скамье          | —                           | dumbbells              |
| 63  | Preacher Curl                             | Подъём EZ-грифа на бицепс на скамье Скотта            | —                           | barbell                |
| 64  | Machine Preacher Curls                    | Сгибания рук в тренажёре Скотта                       | —                           | machine                |
| 65  | Concentration Curls                       | Концентрированные сгибания с гантелью                 | концентрированный подъём    | dumbbells              |
| 66  | Cable Hammer Curls - Rope Attachment      | Молотковые сгибания на нижнем блоке с канатом         | —                           | cable                  |
| 67  | Standing Biceps Cable Curl                | Подъём на бицепс на нижнем блоке стоя                 | —                           | cable                  |
| 68  | Reverse Barbell Curl                      | Подъём штанги на бицепс обратным хватом               | —                           | barbell                |
| 69  | Zottman Curl                              | Сгибания Зоттмана                                     | —                           | dumbbells              |
| 70  | Spider Curl                               | Паучьи сгибания с EZ-грифом                           | паучьи сгибания             | ez-bar                 |
| 71  | Triceps Pushdown                          | Разгибания рук на верхнем блоке                       | —                           | cable                  |
| 72  | Triceps Pushdown - Rope Attachment        | Разгибания рук на верхнем блоке с канатом             | —                           | cable                  |
| 73  | Reverse Grip Triceps Pushdown             | Разгибания рук на блоке обратным хватом               | —                           | cable                  |
| 74  | Lying Triceps Press                       | Французский жим лёжа                                  | французский жим             | ez-bar                 |
| 75  | EZ-Bar Skullcrusher                       | Французский жим EZ-грифа лёжа                         | —                           | ez-bar                 |
| 76  | Standing Dumbbell Triceps Extension       | Французский жим с гантелью стоя                       | —                           | dumbbells              |
| 77  | Triceps Overhead Extension with Rope      | Разгибания рук из-за головы с канатом на нижнем блоке | —                           | cable                  |
| 78  | Tricep Dumbbell Kickback                  | Разгибание рук с гантелями в наклоне                  | кикбэк, откидывания         | dumbbells              |
| 79  | Bench Dips                                | Обратные отжимания от скамьи                          | —                           | body-only              |
| 80  | Barbell Full Squat                        | Глубокие приседания со штангой                        | —                           | barbell                |
| 81  | Front Squat (Clean Grip)                  | Фронтальные приседания (хват как при взятии на грудь) | —                           | barbell                |
| 82  | Goblet Squat                              | Гоблет-присед с гирей                                 | гоблет, кубковый присед     | kettlebell             |
| 83  | Hack Squat                                | Гакк-приседания в тренажёре                           | гакк                        | machine                |
| 84  | Smith Machine Squat                       | Приседания в Смите                                    | —                           | machine                |
| 85  | Barbell Lunge                             | Выпады со штангой                                     | —                           | barbell                |
| 86  | Barbell Walking Lunge                     | Выпады со штангой в ходьбе                            | —                           | barbell                |
| 87  | Dumbbell Rear Lunge                       | Обратные выпады с гантелями                           | —                           | dumbbells              |
| 88  | Dumbbell Step Ups                         | Зашагивания на платформу с гантелями                  | —                           | dumbbells              |
| 89  | Seated Leg Curl                           | Сгибания ног сидя                                     | —                           | machine                |
| 90  | Seated Calf Raise                         | Подъёмы на носки сидя в тренажёре                     | —                           | machine                |
| 91  | Standing Barbell Calf Raise               | Подъёмы на носки стоя со штангой                      | —                           | barbell                |
| 92  | Thigh Abductor                            | Разведение ног в тренажёре                            | —                           | machine                |
| 93  | Thigh Adductor                            | Сведение ног в тренажёре                              | —                           | machine                |
| 94  | Barbell Hip Thrust                        | Хип-траст со штангой                                  | ягодичный мост от скамьи    | barbell                |
| 95  | Glute Kickback                            | Отведение согнутой ноги назад на четвереньках         | —                           | body-only              |
| 96  | Crunches                                  | Скручивания                                           | —                           | body-only              |
| 97  | Plank                                     | Планка                                                | —                           | body-only              |
| 98  | Cable Crunch                              | Скручивания на блоке стоя на коленях                  | молитва                     | cable                  |
| 99  | Russian Twist                             | Русские скручивания                                   | русский твист               | body-only              |
| 100 | Ab Roller                                 | Раскатка ролика для пресса                            | ролик                       | other                  |

## 5. Заметки переводчика

Где источник противоречит себе, название придумано или термин спорный.

### Партия 04

- Cable_Seated_Lateral_Raise: в источнике наклон вперёд — по сути задняя дельта; «Разведения в стороны в наклоне сидя на нижних блоках».
- Chair_Squat: по источнику это присед со штангой с выносом стоп вперёд.
- Cable_Rope_Rear-Delt_Rows, Chain_Handle_Extension, Chain_Press: описательные названия, устоявшихся нет.
- Car_Drivers: «Руль с блином» (синоним «руль»), сленг неустойчив.
- Car_Deadlift (стронгмен): казахское «Көлікпен өлі тартылыс» — калька.
- Казахский: «өлі тартылыс», «төрт тағандап», «бала позасы» — наименее уверенные.

### Партия 20

- Stiff-Legged_Dumbbell_Deadlift: в источнике дыхание наоборот; переведено привычно (вдох вниз, выдох вверх).
- Standing_Inner-Biceps_Curl, Standing_Olympic_Plate_Hand_Squeeze, Standing_One-Arm_Dumbbell_Curl_Over_Incline_Bench, Straight_Raises_on_Incline_Bench: описательные названия.
- Синонимы под вопросом: «пуловер на блоке» (Straight-Arm_Pulldown), «мёртвая тяга» (Stiff-Legged_Barbell_Deadlift).
- Казахский: «жим» → «итеру» («армейлік итеру»), «француз жимы».

### Партия 16

- Rickshaw_Carry / Rickshaw_Deadlift: «рикша» — стронгмен-сленг не уточнён.
- Rocky_Pull-Ups_Pulldowns, Rocket_Jump: описательные/дословные названия.
- Синонимы под вопросом: «молитва» (Rope_Crunch), «пуловер» (Rope_Straight-Arm_Pulldown), «выкруты», «кикбэк» (Seated_Bent-Over_*_Triceps_Extension), «русский твист», «армейский жим сидя», «махи на заднюю дельту», «горизонтальная тяга», «складка сидя», «ножницы».
- Seated_Close-Grip_Concentration_Barbell_Curl: в источнике в шаге 3 «гантели» — переведено «штанга».

### Партия 06

- Dumbbell_Lying_Pronation / Dumbbell_Lying_Supination: по инструкции это наружная ротация плеча, названы по движению. ВНИМАНИЕ: мышцы источника — предплечья; стоит перенести в задние дельты.
- Dumbbell_Raise: по инструкции — тяга гантелей к подбородку.
- Dumbbell_Incline_Shoulder_Raise: шраг-подобный подъём плеч на наклонной скамье.
- Синонимы под вопросом: «брусья» на обеих версиях отжиманий, «паучьи сгибания», «протяжка», «швунг жимовой», «ослик», «разводка», «французский жим» на обоих разгибаниях.

### Партия 13

- Гиревые термины (длинный цикл, жимовой швунг, «в ножницы», «пара-жим», «на открытую ладонь»): проверить; казахские «серпе көтеру» / «жұлқа көтеру».
- One_Leg_Barbell_Squat: по описанию — болгарские приседания со штангой.
- One_Arm_Chin-Up: по описанию — одна рука на перекладине, другая на полотенце.
- One-Arm_Side_Deadlift: синоним «чемоданная тяга». One-Arm_Long_Bar_Row: «лэндмайн» в шагах.

### Партия 19

- Spell_Caster: название придумано («заклинатель»).
- Split_Squats (растяжка): по движению — прыжковые выпады.
- Synonyms: «болгарка», «обратный дровосек», «дровосек», «кикбэк» (двуручный вариант).
- Snatch_Pull «Рывковая протяжка», Snatch_Shrug «Рывковые шраги» — тяжелоатлетические термины проверить.
- Squats_-_With_Bands: ошибка дыхания в источнике, шаг без дыхания.

### Партия 05

- Clean: во втором шаге источника пусто — содержание первого шага разнесено на два.
- Decline_Dumbbell_Bench_Press: ошибка дыхания в источнике, исправлено на «на вдохе».
- Clean_Deadlift / Clean_Pull / Clean_Shrug: «…хватом для взятия», «тяга для взятия на грудь» — термины не устоялись (возможно «толчковая тяга»).
- Буквальные названия: «Распятие», «Колесо Конана», «Цирковая гантель», «кокон», «танцор», «часы».
- Синонимы: «жим узким», «концентрированный подъём», «молотки через корпус» (наименее уверенно).

### Партия 15

- Pull_Through: синоним «пулл-тру» под вопросом. Rack_Pulls: «тяга с плинтов».
- Rack_Delivery, Return_Push_from_Stance, Quick_Leap: описательные названия.
- Push_Press: «Жимовой швунг»; Reverse_Band_*: «с облегчающей резиной».
- Казахский: отжимания «серпілу», скручивания «бұралу», приседания «отырып-тұру», становая — заимствование.

### Партия 17

- Seated_Head_Harness_Neck_Resistance: «упряжь», разгибание/сгибание — догадка.
- Shotgun_Row («шотган»), Single-Arm_Linear_Jammer («джаммер», «лэндмайн»): транслитерации.
- Side_Jackknife: без инструкций, название — догадка. Side_Laterals_to_Front_Raise: шаг 5 источника неясен.

### Партия 11

- Leverage_Deadlift: в источнике пропущен сам подъём — добавлено «Встаньте, разгибая таз и колени».
- London_Bridges, Linear_3-Part_Start_Technique, Looking_At_Ceiling, Leverage_Iso_Row («раздельная»): вольные/описательные переводы.
- «лендмайн» vs «мина» в зале.

### Партия 01

- Band_Hip_Adductions: по шагам это отведение ноги (абдукция) — названо «Отведение ноги в сторону с резиной». Мышцы источника — приводящие; стоит проверить.
- Anti-Gravity_Press, Around_The_Worlds («Кругосветка»), Atlas_Stone_Trainer, Band_Good_Morning_Pull_Through: описательные.
- Синонимы: «ролик», «молотки», «тяга ренегата».

### Партия 10

- Isometric_Wipers «Дворники» — своё название. JM_Press «JM-жим».
- Синонимы: «складка», «книжка» (Jackknife_Sit-Up), «пистолетик», «выход на кольцах» (Kipping_Muscle_Up — шире, чем нужно).
- Kettlebell_Sumo_High_Pull: по инструкции тяга к плечам, а не к подбородку.
- Knee_Hip_Raise_On_Parallel_Bars: по инструкции — подъём ног в упоре (стойка для пресса).
- Казахский: «серпу», «отырыңқырау», «түрікше тұру», «шабуыл», «тапанша».

### Партия 07

- Dumbbell_Scaption «скапшн», EZ-Bar_Skullcrusher «Французский жим EZ-грифа лёжа», Flexor_Incline_Dumbbell_Curls — неточные названия.
- Floor_Glute-Ham_Raise: «Нордические сгибания ног на полу».
- Flutter_Kicks: в источнике лёжа на животе на скамье.
- External_Rotation, Dumbbell_Squat_To_A_Bench: путаница в источнике, переведено по смыслу/дословно.
- Синонимы: «эллипс», «фейс-пулл», «фермерская прогулка», «фермерская походка».

### Партия 08

- Glute_Ham_Raise «Глют-хэм рейз», Groiners, Frankenstein_Squat, Gorilla_Chin_Crunch: описательные/транслитерации.
- Full_Range-Of-Motion_Lat_Pulldown: в названии потеряна деталь со скрещёнными руками.
- Hammer_Grip_Incline_DB_Bench_Press, Hang_Clean: путаница/пропуски в источнике.
- Синоним «кубковый присед» (Goblet_Squat) под вопросом.

### Партия 18

- Smith_Incline_Shoulder_Raise, Smith_Machine_Hip_Raise (по сути обратные скручивания), Smith_Machine_Reverse_Calf_Raises: название по источнику, движение спорное.
- Snatch_Balance «Уход в рывковый сед со штангой за головой» — проверить термин.
- Smith_Machine_Stiff-Legged_Deadlift: дыхание по источнику (выдох вниз) — наоборот привычному.
- Синонимы: «пистолет», «протяжка».

### Партия 12

- Natural_Glute_Ham_Raise «Скандинавские сгибания ног» — близко, но не то же самое.
- Muscle_Up: «Выход силой на кольцах» (по шагам — кольца).
- Moving_Claw_Series, Lying_Crossover: описательные.
- Lying_Rear_Delt_Raise, Narrow_Stance_Squats: убраны противоречивые фразы источника.
- Синонимы: «гильотина», «жим гильотина» (Neck_Press), «французский жим», «альпинист», «гакк».

### Партия 14

- Otis-Up, Power_Stairs: описательные. Power_Partials: в оригинале полный подъём до плеч.
- Palms-Down wrist curls: в зале часто «разгибания кистей».
- Тяжелоатлетика: «в стойку», «с плинтов»; казахский «кеудеге тұрып көтеру», «тұрып жұлқа көтеру», «Толчоктық швунг».
- Синонимы: «брусья», «русский твист», «отжимания с хлопком», «взятие на грудь», «швунг».
- Казахская анатомия: «кіші жіліншік бұлшықеттері», «артқы үлкен жіліншік бұлшықеті», «алмұрт тәрізді бұлшықет».

### Партия 03

- Bent_Over_*_Long_Bar_Row: «Тяга Т-грифа (одной рукой) в наклоне» — по сути тяга в лэндмайне; лишняя фраза источника убрана.
- Body-Up, Body_Tricep_Press, Bodyweight_Mid_Row, Bottoms_Up, Box_Skip, Cable_Judo_Flip: описательные.
- Cable_Hip_Adduction: в источнике «abduct» по ошибке — переведено «приведение».
- Cable_Incline_Pushdown: по движению пуловер — «Пуловер на верхнем блоке лёжа на наклонной скамье».
- Синонимы: «бокс-присед», «бабочка», «пек-дек», «молитва».

### Партия 09

- Incline_Bench_Pull: оборудование «штанга», в инструкции гантели — переведено по инструкции. ВНИМАНИЕ: оборудование импортируется как barbell.
- Incline_Push-Up_Depth_Jump: по сути ноги на возвышении.
- Iron_Cross: нет инструкций; Iron_Crosses_stretch → «Скорпион».
- Hyperextensions_Back_Extensions: ошибка дыхания в источнике исправлена.
- Inverted_Row: «Австралийские подтягивания», синоним «горизонтальные подтягивания».

### Партия 02

- Barbell_Squat_To_A_Bench: пустой шаг источника — второе предложение шага 1 перенесено.
- Barbell_Curls_Lying_Against_An_Incline: «лёжа спиной» — догадка.
- Barbell_Shoulder_Press: противоречие в шаге 2 источника — исходное положение «руки выпрямлены над головой».
- Barbell_Hip_Thrust: «Хип-траст», синоним «ягодичный мост от скамьи»; «гакк» на Barbell_Hack_Squat может путаться с тренажёром.
- Казахский: «выпад», «кері серпілу», «әбзел», «сет».

### Партия 21

- Suspended_Row: в источнике «protract» — переведено «сводя лопатки».
- TRX-названия (Suspended_*) — свои; Suspended_Split_Squat «Болгарские выпады на петлях TRX».
- Stride_Jump_Crossover, The_Straddle, Upper_Back-Leg_Grab, Tuck_Crunch: описательные.
- Two-Arm_Kettlebell_Military_Press: гири «чуть позади головы» — по источнику.
- Синонимы: «кикбэк», «откидывания», «переворот шины», «кантовка шины», «трейлраннинг», «трейл».

### Партия 22

- Weighted_Squat: по источнику — приседания с грузом на поясе между скамьями.
- Wind_Sprints: по источнику — попеременные подъёмы коленей в висе (не спринт).
- Vertical_Swing, Windmills, Worlds_Greatest_Stretch, Wrist_Roller, Wrist_Rotations_with_Straight_Bar, Yoke_Walk («ярмо», «йок»), Wide_Stance_Stiff_Legs: описательные/дословные.
- Синоним «протяжка» (Upright_Barbell_Row).
