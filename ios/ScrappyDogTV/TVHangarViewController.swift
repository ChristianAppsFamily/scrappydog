import UIKit

final class TVHangarViewController: UIViewController {
    private let routes = TVGameCatalog.routes
    private let dogs = TVGameCatalog.dogs
    private var selectedRoute = 0
    private var selectedDog = 0

    private let titleLabel = UILabel()
    private let routeLabel = UILabel()
    private let dogLabel = UILabel()
    private let flyButton = UIButton(type: .system)
    private let practiceButton = UIButton(type: .system)
    private let routePrev = UIButton(type: .system)
    private let routeNext = UIButton(type: .system)
    private let dogPrev = UIButton(type: .system)
    private let dogNext = UIButton(type: .system)
    private let preview = UIImageView()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.06, green: 0.11, blue: 0.18, alpha: 1)

        titleLabel.text = "Scrappy Dog"
        titleLabel.font = .systemFont(ofSize: 64, weight: .bold)
        titleLabel.textColor = UIColor(red: 0.95, green: 0.78, blue: 0.36, alpha: 1)

        routeLabel.font = .systemFont(ofSize: 42, weight: .semibold)
        routeLabel.textColor = .white
        dogLabel.font = .systemFont(ofSize: 34, weight: .medium)
        dogLabel.textColor = UIColor(white: 0.85, alpha: 1)

        preview.contentMode = .scaleAspectFit
        preview.clipsToBounds = true

        configure(button: routePrev, title: "◀ Route")
        configure(button: routeNext, title: "Route ▶")
        configure(button: dogPrev, title: "◀ Dog")
        configure(button: dogNext, title: "Dog ▶")
        configure(button: flyButton, title: "Fly Now", primary: true)
        configure(button: practiceButton, title: "Practice")

        routePrev.addTarget(self, action: #selector(prevRoute), for: .primaryActionTriggered)
        routeNext.addTarget(self, action: #selector(nextRoute), for: .primaryActionTriggered)
        dogPrev.addTarget(self, action: #selector(prevDog), for: .primaryActionTriggered)
        dogNext.addTarget(self, action: #selector(nextDog), for: .primaryActionTriggered)
        flyButton.addTarget(self, action: #selector(flyReal), for: .primaryActionTriggered)
        practiceButton.addTarget(self, action: #selector(flyPractice), for: .primaryActionTriggered)

        let routeRow = UIStackView(arrangedSubviews: [routePrev, routeLabel, routeNext])
        routeRow.axis = .horizontal
        routeRow.alignment = .center
        routeRow.spacing = 28
        routeRow.distribution = .equalCentering

        let dogRow = UIStackView(arrangedSubviews: [dogPrev, dogLabel, dogNext])
        dogRow.axis = .horizontal
        dogRow.alignment = .center
        dogRow.spacing = 28
        dogRow.distribution = .equalCentering

        let actions = UIStackView(arrangedSubviews: [flyButton, practiceButton])
        actions.axis = .horizontal
        actions.spacing = 24
        actions.alignment = .center

        let stack = UIStackView(arrangedSubviews: [titleLabel, preview, routeRow, dogRow, actions])
        stack.axis = .vertical
        stack.alignment = .center
        stack.spacing = 36
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)

        NSLayoutConstraint.activate([
            stack.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            stack.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            stack.widthAnchor.constraint(lessThanOrEqualTo: view.widthAnchor, multiplier: 0.86),
            preview.widthAnchor.constraint(equalToConstant: 720),
            preview.heightAnchor.constraint(equalToConstant: 280),
            flyButton.widthAnchor.constraint(greaterThanOrEqualToConstant: 240),
            practiceButton.widthAnchor.constraint(greaterThanOrEqualToConstant: 240),
        ])

        refreshLabels()
    }

    private func configure(button: UIButton, title: String, primary: Bool = false) {
        button.setTitle(title, for: .normal)
        button.titleLabel?.font = .systemFont(ofSize: 30, weight: .semibold)
        button.contentEdgeInsets = UIEdgeInsets(top: 18, left: 28, bottom: 18, right: 28)
        button.layer.cornerRadius = 12
        button.clipsToBounds = true
        if primary {
            button.backgroundColor = UIColor(red: 0.95, green: 0.78, blue: 0.36, alpha: 1)
            button.setTitleColor(UIColor(red: 0.14, green: 0.1, blue: 0.05, alpha: 1), for: .normal)
        } else {
            button.backgroundColor = UIColor(white: 0.16, alpha: 1)
            button.setTitleColor(.white, for: .normal)
        }
    }

    private func refreshLabels() {
        let route = routes[selectedRoute]
        let dog = dogs[selectedDog]
        routeLabel.text = route.name
        dogLabel.text = dog.name
        preview.image = TVAssetStore.image(relativePath: "Level/\(route.id)/background.png")
            ?? TVAssetStore.image(relativePath: "DogBreeds/\(dog.id)/hero0001.png")
    }

    @objc private func prevRoute() {
        selectedRoute = (selectedRoute + routes.count - 1) % routes.count
        refreshLabels()
    }

    @objc private func nextRoute() {
        selectedRoute = (selectedRoute + 1) % routes.count
        refreshLabels()
    }

    @objc private func prevDog() {
        selectedDog = (selectedDog + dogs.count - 1) % dogs.count
        refreshLabels()
    }

    @objc private func nextDog() {
        selectedDog = (selectedDog + 1) % dogs.count
        refreshLabels()
    }

    @objc private func flyReal() {
        presentFlight(practice: false)
    }

    @objc private func flyPractice() {
        presentFlight(practice: true)
    }

    private func presentFlight(practice: Bool) {
        let flight = TVFlightViewController(
            route: routes[selectedRoute],
            dog: dogs[selectedDog],
            practice: practice
        )
        flight.modalPresentationStyle = .fullScreen
        present(flight, animated: true)
    }
}
